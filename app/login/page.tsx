"use client";

import { useState } from "react";
import { RecaptchaVerifier, signInWithEmailAndPassword, signInWithPhoneNumber } from "firebase/auth";
import { AppShell } from "../../components/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardBody } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { auth } from "../../lib/firebaseClient";

const roles = [
  { id: "CITIZEN", label: "Citizen / Worker (OTP)" },
  { id: "WORKER", label: "Citizen / Worker (OTP)" },
  { id: "OFFICER", label: "Officer (Email + Password)" }
];

export default function LoginPage() {
  const [role, setRole] = useState("CITIZEN");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState<any>(null);
  const [status, setStatus] = useState<string | null>(null);

  const ensureRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", { size: "invisible" });
    }
    return (window as any).recaptchaVerifier;
  };

  const sendOtp = async () => {
    setStatus(null);
    try {
      const verifier = ensureRecaptcha();
      const result = await signInWithPhoneNumber(auth, phone, verifier);
      setConfirmation(result);
      setStatus("OTP sent. Use emulator test code for local flow.");
    } catch (error: any) {
      setStatus(error?.message ?? "Unable to send OTP.");
    }
  };

  const verifyOtp = async () => {
    if (!confirmation) return;
    setStatus(null);
    try {
      await confirmation.confirm(otp);
      setStatus("Signed in.");
    } catch (error: any) {
      setStatus(error?.message ?? "OTP verification failed.");
    }
  };

  const loginOfficer = async () => {
    setStatus(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setStatus("Signed in.");
    } catch (error: any) {
      setStatus(error?.message ?? "Sign in failed.");
    }
  };

  return (
    <AppShell title="Access control" subtitle="Authenticate with Firebase Auth and role claims.">
      <Card>
        <CardBody>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-3">
              <p className="section-title">Choose login mode</p>
              <Select value={role} onChange={(event) => setRole(event.target.value)}>
                {roles.map((item, index) => (
                  <option key={`${item.id}-${index}`} value={item.id}>
                    {item.id} - {item.label}
                  </option>
                ))}
              </Select>
              <Badge tone="neutral">Role is enforced by Firestore rules + custom claims.</Badge>
            </div>

            {role === "OFFICER" ? (
              <div className="space-y-3">
                <label className="field-label">Officer email</label>
                <Input type="email" placeholder="officer@demo.local" value={email} onChange={(e) => setEmail(e.target.value)} />
                <label className="field-label">Password</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <Button onClick={loginOfficer}>Sign in as officer</Button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="field-label">Phone number</label>
                <Input placeholder="+919900000001" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <Button onClick={sendOtp}>Send OTP</Button>
                {confirmation ? (
                  <>
                    <label className="field-label">OTP code</label>
                    <Input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" />
                    <Button variant="outline" onClick={verifyOtp}>
                      Verify OTP
                    </Button>
                  </>
                ) : null}
              </div>
            )}
          </div>
          <div id="recaptcha-container" />
          {status ? <p className="mt-4 text-sm text-[color:var(--ink-soft)]">{status}</p> : null}
        </CardBody>
      </Card>
    </AppShell>
  );
}
