import * as vscode from "vscode";

import {
  canCountTextContent,
  canCountTextLength
} from "./contentPolicy";
import type { CountabilityDecision, TextScope } from "./contentPolicy";
import { readCounterConfig } from "./config";
import {
  SUPPORTED_ENCODINGS,
  SUPPORTED_MODELS
} from "./configValues";
import type { CounterConfig, CountingMode, SupportedEncoding, SupportedModel } from "./configValues";
import { canCountDocument, PRIVACY_SUMMARY } from "./privacy";
import { countTokenSegments, disposeTokenizers, TokenCountResult } from "./tokenizer";

interface TextToCount {
  readonly texts: readonly string[];
  readonly scope: "file" | "selection";
}

type TextToCountDecision =
  | {
      readonly ok: true;
      readonly value: TextToCount;
    }
  | {
      readonly ok: false;
      readonly message: string;
    };

interface CounterSourcePick extends vscode.QuickPickItem {
  readonly mode: CountingMode;
  readonly value: SupportedEncoding | SupportedModel;
}

interface ConfigurationTargetPick extends vscode.QuickPickItem {
  readonly target: vscode.ConfigurationTarget;
}

const TOKEN_COUNT_FAILED_MESSAGE =
  "Local Token Counter: token counting failed. The tokenizer could not process this text.";

export function activate(context: vscode.ExtensionContext): void {
  const controller = new LocalTokenCounterController();

  context.subscriptions.push(
    controller,
    vscode.commands.registerCommand("localTokenCounter.countActiveFile", () => controller.countActiveFile()),
    vscode.commands.registerCommand("localTokenCounter.countSelection", () => controller.countSelection()),
    vscode.commands.registerCommand("localTokenCounter.chooseCounterSource", () => controller.chooseCounterSource())
  );
}

export function deactivate(): void {
  disposeTokenizers();
}

class LocalTokenCounterController implements vscode.Disposable {
  private readonly subscriptions: vscode.Disposable[] = [];
  private statusBarItem: vscode.StatusBarItem | undefined;
  private updateTimer: NodeJS.Timeout | undefined;

  public constructor() {
    this.subscriptions.push(
      vscode.window.onDidChangeActiveTextEditor(() => this.scheduleUpdate()),
      vscode.window.onDidChangeTextEditorSelection((event) => {
        if (event.textEditor === vscode.window.activeTextEditor) {
          this.scheduleUpdate(event.textEditor.document);
        }
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document === vscode.window.activeTextEditor?.document) {
          this.scheduleUpdate(event.document);
        }
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration("localTokenCounter")) {
          if (event.affectsConfiguration("localTokenCounter.displayOnRightSide")) {
            this.recreateStatusBarItem();
          }

          this.scheduleUpdate();
        }
      })
    );

    this.scheduleUpdate();
  }

  public dispose(): void {
    if (this.updateTimer !== undefined) {
      clearTimeout(this.updateTimer);
      this.updateTimer = undefined;
    }

    this.statusBarItem?.dispose();
    vscode.Disposable.from(...this.subscriptions).dispose();
  }

  public countActiveFile(): void {
    const editor = vscode.window.activeTextEditor;

    if (editor === undefined) {
      void vscode.window.showInformationMessage("Local Token Counter: no active editor.");
      return;
    }

    const config = readCounterConfig();
    const decision = canCountDocument(editor.document, config);

    if (!decision.ok) {
      void vscode.window.showInformationMessage(`Local Token Counter: ${decision.reason}`);
      return;
    }

    const textDecision = getFullDocumentTextToCount(editor.document, config);

    if (!textDecision.ok) {
      void vscode.window.showInformationMessage(`Local Token Counter: ${textDecision.message}`);
      this.updateStatusBar();
      return;
    }

    try {
      const result = countTokenSegments(textDecision.value.texts, config);
      void vscode.window.showInformationMessage(formatMessage("Active file", result, config));
      this.updateStatusBar();
    } catch {
      void vscode.window.showWarningMessage(TOKEN_COUNT_FAILED_MESSAGE);
      this.updateStatusBar();
    }
  }

  public countSelection(): void {
    const editor = vscode.window.activeTextEditor;

    if (editor === undefined) {
      void vscode.window.showInformationMessage("Local Token Counter: no active editor.");
      return;
    }

    const config = readCounterConfig();
    const decision = canCountDocument(editor.document, config);

    if (!decision.ok) {
      void vscode.window.showInformationMessage(`Local Token Counter: ${decision.reason}`);
      return;
    }

    const textDecision = getSelectionTextToCount(editor, config);

    if (!textDecision.ok && textDecision.message === "No selected text.") {
      void vscode.window.showInformationMessage("Local Token Counter: no selected text.");
      return;
    }

    if (!textDecision.ok) {
      void vscode.window.showInformationMessage(`Local Token Counter: ${textDecision.message}`);
      this.updateStatusBar();
      return;
    }

    try {
      const result = countTokenSegments(textDecision.value.texts, config);
      void vscode.window.showInformationMessage(formatMessage("Selection", result, config));
      this.updateStatusBar();
    } catch {
      void vscode.window.showWarningMessage(TOKEN_COUNT_FAILED_MESSAGE);
      this.updateStatusBar();
    }
  }

  public async chooseCounterSource(): Promise<void> {
    const currentConfig = readCounterConfig();
    const picked = await vscode.window.showQuickPick(buildCounterSourcePicks(currentConfig), {
      title: "Choose local token counter source",
      placeHolder: "OpenAI-compatible encodings are counted locally by this extension."
    });

    if (picked === undefined) {
      return;
    }

    const target = await pickConfigurationTarget();

    if (target === undefined) {
      return;
    }

    try {
      const config = vscode.workspace.getConfiguration("localTokenCounter");
      await config.update("countingMode", picked.mode, target);

      if (picked.mode === "encoding") {
        await config.update("encoding", picked.value, target);
      } else {
        await config.update("model", picked.value, target);
      }
    } catch {
      void vscode.window.showWarningMessage(
        "Local Token Counter: unable to update settings. Your workspace or user settings may be read-only."
      );
      return;
    }

    this.scheduleUpdate();
  }

  private scheduleUpdate(document = vscode.window.activeTextEditor?.document): void {
    if (this.updateTimer !== undefined) {
      clearTimeout(this.updateTimer);
    }

    const config = readCounterConfig();
    const delay = getUpdateDelay(document, config);

    this.updateTimer = setTimeout(() => {
      this.updateTimer = undefined;
      this.updateStatusBar();
    }, delay);
  }

  private updateStatusBar(): void {
    const editor = vscode.window.activeTextEditor;
    const statusBarItem = this.getStatusBarItem();

    if (editor === undefined) {
      statusBarItem.hide();
      return;
    }

    const config = readCounterConfig();
    const decision = canCountDocument(editor.document, config);

    if (!decision.ok) {
      statusBarItem.text = "$(symbol-number) Tokens: skipped";
      statusBarItem.tooltip = `${decision.reason}\n\n${PRIVACY_SUMMARY}`;
      statusBarItem.show();
      return;
    }

    try {
      const textDecision = getTextToCount(editor, config);

      if (!textDecision.ok) {
        statusBarItem.text = "$(symbol-number) Tokens: skipped";
        statusBarItem.tooltip = `${textDecision.message}\n\n${PRIVACY_SUMMARY}`;
        statusBarItem.show();
        return;
      }

      const textToCount = textDecision.value;
      const result = countTokenSegments(textToCount.texts, config);
      statusBarItem.text = formatStatusText(result.tokenCount, textToCount.scope);
      statusBarItem.tooltip = formatTooltip(result, config, textToCount.scope);
      statusBarItem.command = "localTokenCounter.chooseCounterSource";
      statusBarItem.show();
    } catch {
      statusBarItem.text = "$(error) Token count failed";
      statusBarItem.tooltip = TOKEN_COUNT_FAILED_MESSAGE;
      statusBarItem.show();
    }
  }

  private getStatusBarItem(): vscode.StatusBarItem {
    if (this.statusBarItem !== undefined) {
      return this.statusBarItem;
    }

    const config = readCounterConfig();
    const alignment = config.displayOnRightSide ? vscode.StatusBarAlignment.Right : vscode.StatusBarAlignment.Left;
    this.statusBarItem = vscode.window.createStatusBarItem(alignment, 100);
    this.statusBarItem.name = "Local Token Counter";
    this.statusBarItem.command = "localTokenCounter.chooseCounterSource";
    return this.statusBarItem;
  }

  private recreateStatusBarItem(): void {
    this.statusBarItem?.dispose();
    this.statusBarItem = undefined;
  }
}

function getTextToCount(editor: vscode.TextEditor, config: CounterConfig): TextToCountDecision {
  if (config.countSelections && hasSelectedText(editor)) {
    return getSelectionTextToCount(editor, config);
  }

  return getFullDocumentTextToCount(editor.document, config);
}

function getFullDocumentTextToCount(document: vscode.TextDocument, config: CounterConfig): TextToCountDecision {
  const lengthDecision = canCountTextLength(getDocumentLength(document), config.maxFileCharCount, "file");

  if (!lengthDecision.ok) {
    return countabilityToTextDecision(lengthDecision);
  }

  return buildTextDecision([document.getText()], "file");
}

function getSelectionTextToCount(editor: vscode.TextEditor, config: CounterConfig): TextToCountDecision {
  const selectedTexts = getSelectedTexts(editor);
  const selectedCodeUnitCount = selectedTexts.reduce((total, text) => total + text.length, 0);

  if (selectedCodeUnitCount === 0) {
    return {
      ok: false,
      message: "No selected text."
    };
  }

  const lengthDecision = canCountTextLength(selectedCodeUnitCount, config.maxFileCharCount, "selection");

  if (!lengthDecision.ok) {
    return countabilityToTextDecision(lengthDecision);
  }

  return buildTextDecision(selectedTexts, "selection");
}

function buildTextDecision(texts: readonly string[], scope: TextScope): TextToCountDecision {
  const contentDecision = canCountSegmentsContent(texts, scope);

  if (!contentDecision.ok) {
    return countabilityToTextDecision(contentDecision);
  }

  return {
    ok: true,
    value: {
      texts,
      scope
    }
  };
}

function canCountSegmentsContent(texts: readonly string[], scope: TextScope): CountabilityDecision {
  for (const text of texts) {
    const decision = canCountTextContent(text, scope);

    if (!decision.ok) {
      return decision;
    }
  }

  return { ok: true };
}

function countabilityToTextDecision(decision: CountabilityDecision): TextToCountDecision {
  if (decision.ok) {
    throw new Error("Expected a skipped countability decision.");
  }

  return {
    ok: false,
    message: decision.message
  };
}

function getSelectedTexts(editor: vscode.TextEditor): string[] {
  return editor.selections
    .filter((selection) => !selection.isEmpty)
    .map((selection) => editor.document.getText(selection));
}

function hasSelectedText(editor: vscode.TextEditor): boolean {
  return editor.selections.some((selection) => !selection.isEmpty);
}

function getUpdateDelay(document: vscode.TextDocument | undefined, config: CounterConfig): number {
  if (document === undefined) {
    return config.debounceMs;
  }

  return getDocumentLength(document) >= config.largeFileCharThreshold ? config.largeFileDebounceMs : config.debounceMs;
}

function getDocumentLength(document: vscode.TextDocument): number {
  const lastLine = document.lineAt(document.lineCount - 1);
  return document.offsetAt(lastLine.range.end);
}

function buildCounterSourcePicks(config: CounterConfig): CounterSourcePick[] {
  const encodingPicks = SUPPORTED_ENCODINGS.map((encoding): CounterSourcePick => {
    const isActive = config.countingMode === "encoding" && config.encoding === encoding;

    return {
      label: `${isActive ? "$(check) " : ""}${encoding}`,
      description: "encoding",
      detail: "Count locally with this OpenAI-compatible encoding.",
      mode: "encoding",
      value: encoding
    };
  });

  const modelPicks = SUPPORTED_MODELS.map((model): CounterSourcePick => {
    const isActive = config.countingMode === "model" && config.model === model;

    return {
      label: `${isActive ? "$(check) " : ""}${model}`,
      description: "model mapping",
      detail: "Count locally using this model's OpenAI-compatible encoding mapping.",
      mode: "model",
      value: model
    };
  });

  return [...encodingPicks, ...modelPicks];
}

async function pickConfigurationTarget(): Promise<vscode.ConfigurationTarget | undefined> {
  if (vscode.workspace.workspaceFolders === undefined || vscode.workspace.workspaceFolders.length === 0) {
    return vscode.ConfigurationTarget.Global;
  }

  const picked = await vscode.window.showQuickPick(buildConfigurationTargetPicks(), {
    title: "Choose where to save Local Token Counter settings",
    placeHolder: "Workspace settings affect only this workspace. User settings affect all workspaces."
  });

  return picked?.target;
}

function buildConfigurationTargetPicks(): ConfigurationTargetPick[] {
  return [
    {
      label: "Workspace",
      description: "recommended for project-specific model assumptions",
      detail: "Save the token counter source in this workspace only.",
      target: vscode.ConfigurationTarget.Workspace
    },
    {
      label: "User",
      description: "all workspaces",
      detail: "Save the token counter source globally for your Cursor/VS Code profile.",
      target: vscode.ConfigurationTarget.Global
    }
  ];
}

function formatStatusText(tokenCount: number, scope: TextToCount["scope"]): string {
  const suffix = scope === "selection" ? " selected" : "";
  return `$(symbol-number) ${formatInteger(tokenCount)} tokens${suffix}`;
}

function formatTooltip(result: TokenCountResult, config: CounterConfig, scope: TextToCount["scope"]): string {
  const source =
    config.countingMode === "encoding"
      ? `encoding ${config.encoding}`
      : `model ${config.model} mapped to ${result.encoding}`;

  return [
    `${formatInteger(result.tokenCount)} tokens in ${scope}`,
    `${formatInteger(result.codeUnitCount)} UTF-16 code units`,
    `Source: ${source}`,
    "",
    PRIVACY_SUMMARY
  ].join("\n");
}

function formatMessage(label: string, result: TokenCountResult, config: CounterConfig): string {
  const source =
    config.countingMode === "encoding"
      ? config.encoding
      : `${config.model} (${result.encoding})`;

  return `${label}: ${formatInteger(result.tokenCount)} tokens, ${formatInteger(result.codeUnitCount)} UTF-16 code units via ${source}.`;
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}
