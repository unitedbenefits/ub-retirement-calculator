import AuthScreen from "@/components/auth/AuthScreen";

export const metadata = {
  title: "Advisor sign up | United Benefits",
};

export default function AdvisorSignUpPage() {
  return (
    <AuthScreen
      mode="sign-up"
      path="/advisor/sign-up"
      signInUrl="/advisor/sign-in"
      signUpUrl="/advisor/sign-up"
      forceRedirectUrl="/login"
      advisorSignup
    />
  );
}
