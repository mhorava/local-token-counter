import * as vscode from "vscode";

import { readCounterConfig } from "./config";
import {
  SUPPORTED_ENCODINGS,
  SUPPORTED_MODELS
} from "./configValues";
import type { CounterConfig, CountingMode, SupportedEncoding, SupportedModel } from "./configValues";
import { canCountDocument, PRIVACY_SUMMARY } from "./privacy";
import { countTokens, disposeTokenizers, TokenCountResult } from "./tokenizer";

interface TextToCount {
  readonly text: string;
  readonly scope: "file" | "selection";
}

interface CounterSourcePick extends vscode.QuickPickItem {
  readonly mode: CountingMode;
  readonly value: SupportedEncoding | SupportedModel;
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
      vscode.window.onDidChangeTextEditorSelection(() => this.scheduleUpdate()),
      vscode.workspace.onDidChangeTextDocument((event) => this.scheduleUpdate(event.document)),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration("localTokenCounter")) {
          this.recreateStatusBarItem();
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

    try {
      const result = countTokens(editor.document.getText(), config);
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

    const selectedText = getSelectedText(editor);

    if (selectedText.length === 0) {
      void vscode.window.showInformationMessage("Local Token Counter: no selected text.");
      return;
    }

    const config = readCounterConfig();
    const decision = canCountDocument(editor.document, config);

    if (!decision.ok) {
      void vscode.window.showInformationMessage(`Local Token Counter: ${decision.reason}`);
      return;
    }

    try {
      const result = countTokens(selectedText, config);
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
      placeHolder: "OpenAI-compatible encodings are counted locally. No file content is sent anywhere."
    });

    if (picked === undefined) {
      return;
    }

    const config = vscode.workspace.getConfiguration("localTokenCounter");
    await config.update("countingMode", picked.mode, vscode.ConfigurationTarget.Global);

    if (picked.mode === "encoding") {
      await config.update("encoding", picked.value, vscode.ConfigurationTarget.Global);
    } else {
      await config.update("model", picked.value, vscode.ConfigurationTarget.Global);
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
      const textToCount = getTextToCount(editor, config);
      const result = countTokens(textToCount.text, config);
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

function getTextToCount(editor: vscode.TextEditor, config: CounterConfig): TextToCount {
  const selectedText = config.countSelections ? getSelectedText(editor) : "";

  if (selectedText.length > 0) {
    return {
      text: selectedText,
      scope: "selection"
    };
  }

  return {
    text: editor.document.getText(),
    scope: "file"
  };
}

function getSelectedText(editor: vscode.TextEditor): string {
  return editor.selections
    .filter((selection) => !selection.isEmpty)
    .map((selection) => editor.document.getText(selection))
    .join("\n");
}

function getUpdateDelay(document: vscode.TextDocument | undefined, config: CounterConfig): number {
  if (document === undefined) {
    return config.debounceMs;
  }

  return document.getText().length >= config.largeFileCharThreshold ? config.largeFileDebounceMs : config.debounceMs;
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

function formatStatusText(tokenCount: number, scope: TextToCount["scope"]): string {
  const label = scope === "selection" ? "selected" : "tokens";
  return `$(symbol-number) ${formatInteger(tokenCount)} ${label}`;
}

function formatTooltip(result: TokenCountResult, config: CounterConfig, scope: TextToCount["scope"]): string {
  const source =
    config.countingMode === "encoding"
      ? `encoding ${config.encoding}`
      : `model ${config.model} mapped to ${result.encoding}`;

  return [
    `${formatInteger(result.tokenCount)} tokens in ${scope}`,
    `${formatInteger(result.characterCount)} characters`,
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

  return `${label}: ${formatInteger(result.tokenCount)} tokens, ${formatInteger(result.characterCount)} characters via ${source}.`;
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}
