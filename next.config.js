/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Do not auto-provision a Clerk application when keys are absent.
    // The app falls back to the anonymous calculator instead.
    NEXT_PUBLIC_CLERK_KEYLESS_DISABLED: "true",
  },
};

module.exports = nextConfig;
