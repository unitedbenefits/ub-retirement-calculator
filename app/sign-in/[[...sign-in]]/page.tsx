import AuthScreen from "@/components/auth/AuthScreen";

export const metadata = {
  title: "Sign in | United Benefits",
};

export default function SignInPage() {
  return (
    <AuthScreen
      mode="sign-in"
      path="/sign-in"
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      forceRedirectUrl="/calculator"
    />
  );
}
