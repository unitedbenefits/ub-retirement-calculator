import AuthScreen from "@/components/auth/AuthScreen";

export const metadata = {
  title: "Advisor sign in | United Benefits",
};

export default function AdvisorSignInPage() {
  return (
    <AuthScreen
      mode="sign-in"
      path="/advisor/sign-in"
      signInUrl="/advisor/sign-in"
      signUpUrl="/advisor/sign-up"
      forceRedirectUrl="/login"
    />
  );
}
