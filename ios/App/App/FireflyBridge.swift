import UIKit
import WebKit
import Capacitor

/// The app's main screen: Capacitor's web view plus Firefly's native plugins.
/// SceneDelegate.swift creates it as the root view controller.
class FireflyViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FireflyPrintPlugin())
        // Match the launch screen while the page loads, so there's no white flash.
        let night = UIColor(red: 20.0/255.0, green: 27.0/255.0, blue: 51.0/255.0, alpha: 1.0)
        view.backgroundColor = night
        webView?.isOpaque = false
        webView?.backgroundColor = night
        webView?.scrollView.backgroundColor = night
    }

    // The app bar is navy in light and dark mode, so the clock and battery stay white.
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
}

/// `FireflyPrint.print({ jobName })` from the web app opens the iOS print sheet
/// (AirPrint, or Save to Files as PDF) for the page currently on screen.
/// The web app calls it from the print edition, whose CSS lays out one
/// US Letter page per `.pg` element.
@objc(FireflyPrintPlugin)
public class FireflyPrintPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FireflyPrintPlugin"
    public let jsName = "FireflyPrint"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise)
    ]

    @objc func print(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let webView = self.bridge?.webView, let host = self.bridge?.viewController else {
                call.reject("The page isn't ready to print yet.")
                return
            }
            let info = UIPrintInfo(dictionary: nil)
            info.outputType = .general
            info.orientation = .portrait
            info.jobName = call.getString("jobName") ?? "Firefly"

            let formatter = webView.viewPrintFormatter()
            formatter.perPageContentInsets = .zero

            let controller = UIPrintInteractionController.shared
            controller.printInfo = info
            controller.printFormatter = formatter
            controller.showsNumberOfCopies = true

            let done: UIPrintInteractionController.CompletionHandler = { _, completed, error in
                if let error = error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve(["completed": completed])
                }
            }
            if UIDevice.current.userInterfaceIdiom == .pad {
                let anchor = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
                controller.present(from: anchor, in: host.view, animated: true, completionHandler: done)
            } else {
                controller.present(animated: true, completionHandler: done)
            }
        }
    }
}
