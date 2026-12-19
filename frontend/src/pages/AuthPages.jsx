import { SignIn, SignUp } from "@clerk/react";

const Wrap = ({ children }) => (
  <section className="mx-auto flex min-h-[80vh] max-w-7xl items-center justify-center px-4 py-16">
    <div className="flex flex-col items-center gap-6">
      <div className="text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#C92A37]">Team only</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Sarusha admin sign-in</h1>
      </div>
      {children}
    </div>
  </section>
);

export const SignInPage = () => (
  <Wrap><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></Wrap>
);

export const SignUpPage = () => (
  <Wrap><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></Wrap>
);
