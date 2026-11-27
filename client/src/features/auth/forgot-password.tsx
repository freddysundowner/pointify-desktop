import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, AuthHeading } from "@/components/brand/auth-shell";
import { ArrowLeft, Mail, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { API_ENDPOINTS, apiCall } from "@/lib/api-config";

export default function ForgotPassword() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const data = await apiCall(API_ENDPOINTS.auth.requestPasswordReset, {
        method: "POST",
        body: JSON.stringify({
          email: email,
        }),
      });

      setIsEmailSent(true);
      toast({
        title: "Reset Email Sent",
        description: "Check your email for password reset instructions.",
        action: <CheckCircle className="w-4 h-4" />,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send reset email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendEmail = async () => {
    setIsLoading(true);
    try {
      const data = await apiCall(API_ENDPOINTS.auth.requestPasswordReset, {
        method: "POST",
        body: JSON.stringify({
          email: email,
        }),
      });

      toast({
        title: "Email Resent",
        description: "Password reset email has been sent again.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to resend email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="p-8">
        <button onClick={() => setLocation("/business-login")} className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-purple-700">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </button>
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50">
          <Mail className="h-6 w-6 text-purple-600" />
        </div>
        <AuthHeading title={isEmailSent ? "Check your email" : "Reset your password"} subtitle={isEmailSent ? "We've sent reset instructions to your email address." : "Enter your email and we'll send you a reset link."} />
          <div>
            {!isEmailSent ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-12"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 bg-purple-600 hover:bg-purple-700 text-white font-medium"
                  disabled={isLoading}
                >
                  {isLoading ? "Sending..." : "Send Reset Instructions"}
                </Button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="text-center p-6 bg-green-50 rounded-lg border border-green-200">
                  <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-3" />
                  <h3 className="font-semibold text-green-800 mb-2">Email Sent Successfully!</h3>
                  <p className="text-sm text-green-700">
                    We've sent password reset instructions to <strong>{email}</strong>
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-sm text-gray-600 text-center">
                    Didn't receive the email? Check your spam folder or try again.
                  </p>
                  
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResendEmail}
                    className="w-full h-12"
                    disabled={isLoading}
                  >
                    {isLoading ? "Resending..." : "Resend Email"}
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Remember your password?{" "}
                <Button
                  variant="link"
                  onClick={() => setLocation("/business-login")}
                  className="text-purple-600 hover:text-purple-700 p-0 h-auto font-medium"
                >
                  Sign in here
                </Button>
              </p>
            </div>
          </div>
      </div>
    </AuthShell>
  );
}