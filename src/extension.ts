import * as vscode from 'vscode';
import { getGroqResponse, getAutocompleteSuggestion } from './groqClient';

export function activate(context: vscode.ExtensionContext) {
    const chatProvider = new BrobitzChatProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider("brobitz-chat-view", chatProvider)
    );

    // Register inline completion provider
    const provider = vscode.languages.registerInlineCompletionItemProvider(
        { language: '*' },
        {
            provideInlineCompletionItems: async (document, position, context, token) => {
                const config = vscode.workspace.getConfiguration('brobitzCoder');
                const enabled = config.get<boolean>('autocompleteEnabled', false);
                if (!enabled) return [];

                const prefix = document.getText(new vscode.Range(new vscode.Position(0, 0), position));
                const model = 'llama-3.3-70b-versatile';
                const suggestion = await getAutocompleteSuggestion(prefix, '', model);
                if (!suggestion) return [];

                return [new vscode.InlineCompletionItem(suggestion, new vscode.Range(position, position))];
            }
        }
    );
    context.subscriptions.push(provider);
}

class BrobitzChatProvider implements vscode.WebviewViewProvider {
    constructor(private readonly _extensionUri: vscode.Uri) {}

    public resolveWebviewView(webviewView: vscode.WebviewView) {
        webviewView.webview.options = { enableScripts: true };
        webviewView.webview.html = this._getHtml(webviewView.webview);

        // Set initial autocomplete state
        const config = vscode.workspace.getConfiguration('brobitzCoder');
        const enabled = config.get<boolean>('autocompleteEnabled', false);
        webviewView.webview.postMessage({ command: 'setAutocomplete', enabled });

        webviewView.webview.onDidReceiveMessage(async (data) => {
            if (data.command === 'sendPrompt') {
                const response = await getGroqResponse(data.text, data.model);
                webviewView.webview.postMessage({ command: 'receiveResponse', text: response });
            } else if (data.command === 'toggleAutocomplete') {
                const config = vscode.workspace.getConfiguration('brobitzCoder');
                await config.update('autocompleteEnabled', data.enabled, vscode.ConfigurationTarget.Global);
            }
        });
    }

    private _getHtml(webview: vscode.Webview) {
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'style.css'));

        return `<!DOCTYPE html>
        <html>
        <head><link rel="stylesheet" href="${styleUri}"></head>
        <body>
            <div class="main-container">
                <div class="header">
                    <div class="title">BROBITZ AI</div>
                    <span class="material-icons" style="font-size:18px; cursor:pointer;" onclick="toggleSettings()">settings</span>
                </div>

                <div id="chat" class="chat-area"></div>

                <div class="controls">
                    <select id="modelSelect" class="select-box">
                        <optgroup label="REASONING">
                            <option value="gpt-oss-120b">GPT OSS 120B</option>
                            <option value="qwen-2.5-coder-32b">QWEN 3 32B</option>
                        </optgroup>
                        <optgroup label="GENERAL">
                            <option value="llama-3.3-70b-versatile">LLAMA 3.3 70B</option>
                            <option value="llama-4-scout">LLAMA 4 SCOUT</option>
                        </optgroup>
                    </select>
                    <input type="text" id="prompt" class="input-field" placeholder="Ask anything..." />
                    <button class="btn-execute" onclick="send()">RUN</button>
                </div>
            </div>

            <div id="settings-menu">
                <div class="header" style="background:transparent; padding:0; margin-bottom:20px; border:none;">
                    <div class="title">SETTINGS</div>
                    <span class="material-icons" style="cursor:pointer;" onclick="toggleSettings()">close</span>
                </div>
                
                <span class="settings-label">AUTOCOMPLETE ENGINE</span>
                <select id="autocompleteSelect" class="select-box" onchange="toggleAutocomplete()">
                    <option value="enabled">ENABLED</option>
                    <option value="disabled">DISABLED</option>
                </select>

                <span class="settings-label">PRIMARY LANGUAGE</span>
                <select class="select-box">
                    <option>TYPESCRIPT</option>
                    <option>C++ / VEX V5</option>
                    <option>PYTHON</option>
                </select>
            </div>

            <script>
                const vscode = acquireVsCodeApi();
                function toggleSettings() {
                    const menu = document.getElementById('settings-menu');
                    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
                }
                function toggleAutocomplete() {
                    const select = document.getElementById('autocompleteSelect');
                    const enabled = select.value === 'enabled';
                    vscode.postMessage({ command: 'toggleAutocomplete', enabled });
                }
                function send() {
                    const text = document.getElementById('prompt').value;
                    const model = document.getElementById('modelSelect').value;
                    if(!text) return;
                    document.getElementById('chat').innerHTML += '<div class="msg user-msg">' + text + '</div>';
                    vscode.postMessage({ command: 'sendPrompt', text, model });
                    document.getElementById('prompt').value = '';
                }
                window.addEventListener('message', event => {
                    const msg = event.data;
                    if (msg.command === 'receiveResponse') {
                        document.getElementById('chat').innerHTML += '<div class="msg ai-msg">' + msg.text + '</div>';
                    } else if (msg.command === 'setAutocomplete') {
                        document.getElementById('autocompleteSelect').value = msg.enabled ? 'enabled' : 'disabled';
                    }
                });
            </script>
        </body>
        </html>`;
    }
}