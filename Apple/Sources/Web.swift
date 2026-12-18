import SwiftUI
import WebKit

enum Page {
  static func script(_ source: String, document: Data, dark: Bool, profile: String) -> String {
    // Keep the reference renderer intact. Supply a private, in-memory storage adapter.
    let seed = document.base64EncodedString()
    let prefs = UserDefaults.standard
    let palette = Data((prefs.string(forKey: "ritm-palette") ?? "emerald").utf8)
      .base64EncodedString()
    let reduced = prefs.string(forKey: "ritm-effects") == "reduced"
    let app = source.replacingOccurrences(of: "localStorage", with: "memory")
      .replacingOccurrences(of: "crypto.randomUUID()", with: "uuid()")
      .replacingOccurrences(of: "Math.random()", with: "uuid()")
      .replacingOccurrences(of: "||!D.limits", with: "")
      .replacingOccurrences(of: "Гость", with: profile)
      .replacingOccurrences(of: "Войти или создать аккаунт", with: profile)
    return """
      const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
      const memory={ritm1:new TextDecoder().decode(Uint8Array.from(atob('\(seed)'),c=>c.charCodeAt(0))),
      'ritm-theme':'\(dark ? "dark":"light")',
      'ritm-palette':atob('\(palette)'),'ritm-effects':'\(reduced ? "reduced" : "normal")',
      getItem(k){return this[k]},setItem(k,v){this[k]=v;webkit.messageHandlers.theme.postMessage({key:k,value:v})}}
      \(app.dropLast(app.hasSuffix("draw()\n") ? 7 : 0))
      let previous=JSON.stringify(data),rendering=false
      persist=()=>{
      if(rendering)return
      const next=JSON.stringify(data)
      if(previous!==next)webkit.messageHandlers.save.postMessage(next)
      previous=next
      }
      const originalProfile=profile
      profile=()=>{const box=document.createElement('div');box.innerHTML=originalProfile();box.querySelector('.col')?.remove();return box.innerHTML}
      const originalDraw=draw
      draw=()=>{
      persist()
      rendering=true
      try{originalDraw()}finally{rendering=false}
      previous=JSON.stringify(data)
      }
      draw()
      """
  }
}

#if os(macOS)
  typealias PlatformView = NSViewRepresentable
#else
  typealias PlatformView = UIViewRepresentable
#endif

struct Dashboard: PlatformView {
  let document: Data
  let profile: String
  let save: (Data) -> Void
  let warn: (String) -> Void
  let confirm: (String, @escaping (Bool) -> Void) -> Void
  class Bridge: NSObject, WKScriptMessageHandler, WKUIDelegate {
    let owner: Dashboard

    init(_ owner: Dashboard) { self.owner = owner }
    func userContentController(
      _ controller: WKUserContentController, didReceive message: WKScriptMessage
    ) {
      guard message.frameInfo.isMainFrame else { return }
      if message.name == "theme", let pair = message.body as? [String: String],
        let key = pair["key"], let value = pair["value"]
      {
        switch key {
        case "ritm-theme": UserDefaults.standard.set(value == "dark", forKey: "dark")
        case "ritm-palette", "ritm-effects": UserDefaults.standard.set(value, forKey: key)
        default: break
        }
      } else if message.name == "save", let raw = message.body as? String {
        owner.save(Data(raw.utf8))
      }
    }
    func webView(
      _ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
      initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void
    ) {
      owner.confirm(message, completionHandler)
    }
    func webView(
      _ view: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
      initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void
    ) {
      owner.warn(message)
      completionHandler()
    }
    #if os(macOS)
      func webView(
        _ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
      ) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.image]
        panel.begin { response in completionHandler(response == .OK ? panel.urls : nil) }
      }
    #endif
  }
  func makeCoordinator() -> Bridge { Bridge(self) }
  func build(_ context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    let bridge = context.coordinator
    for name in ["save", "theme"] { config.userContentController.add(bridge, name: name) }
    let view = WKWebView(frame: .zero, configuration: config)
    view.uiDelegate = bridge
    do {
      let dir = Bundle.main.resourceURL!.appendingPathComponent("dist")
      let source = try String(contentsOf: dir.appendingPathComponent("app.js"), encoding: .utf8)
      let html = try String(contentsOf: dir.appendingPathComponent("index.html"), encoding: .utf8)
      let script = Page.script(
        source, document: document, dark: UserDefaults.standard.bool(forKey: "dark"),
        profile: profile)
      let css = """
        <style>@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}</style>
        """
      view.loadHTMLString(
        html.replacingOccurrences(
          of: "<script src=\"app.js\"></script>", with: css + "<script>" + script + "</script>"),
        baseURL: nil)
    } catch { DispatchQueue.main.async { warn(error.localizedDescription) } }
    return view
  }
  #if os(macOS)
    func makeNSView(context: Context) -> WKWebView { build(context) }
    func updateNSView(_ view: WKWebView, context: Context) {}
  #else
    func makeUIView(context: Context) -> WKWebView { build(context) }
    func updateUIView(_ view: WKWebView, context: Context) {}
  #endif
}
