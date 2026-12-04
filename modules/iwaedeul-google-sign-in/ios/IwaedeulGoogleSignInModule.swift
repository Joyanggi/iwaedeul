import ExpoModulesCore
import GoogleSignIn
import UIKit

public final class IwaedeulGoogleSignInModule: Module {
  public func definition() -> ModuleDefinition {
    Name("IwaedeulGoogleSignIn")

    AsyncFunction("signIn") { (clientId: String, serverClientId: String, hashedNonce: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_GOOGLE_SIGN_IN", "Google sign-in presenter unavailable")
        return
      }
      let signIn = GIDSignIn.sharedInstance
      signIn.configuration = GIDConfiguration(clientID: clientId, serverClientID: serverClientId)
      // Explicit sign-in should present account choice even after a previous sign-in.
      signIn.signOut()
      signIn.signIn(withPresenting: presenter, hint: nil, additionalScopes: nil, nonce: hashedNonce) { result, error in
        if let error = error as NSError?, error.domain == kGIDSignInErrorDomain,
          error.code == GIDSignInError.canceled.rawValue {
          promise.resolve(nil)
        } else if let token = result?.user.idToken?.tokenString {
          promise.resolve(token)
        } else {
          promise.reject("E_GOOGLE_SIGN_IN", "Google sign-in did not return an ID token")
        }
      }
    }.runOnQueue(.main)
  }
}
