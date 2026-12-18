import AuthScreen from "@/components/auth/AuthScreen";

export const metadata = {
  title: "Sign up | United Benefits",
};

export default function SignUpPage() {
  return (
    <AuthScreen
      mode="sign-up"
      path="/sign-up"
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      forceRedirectUrl="/calculator"
    />
  );
}
