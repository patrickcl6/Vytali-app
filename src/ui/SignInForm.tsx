import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useEffect, useState } from 'react';

import { appleSignInAvailable, sendEmailCode, signInWithApple, verifyEmailCode } from '../lib/auth';
import { Button, Field, Muted, Row } from './kit';
import { colors } from './theme';

/** Sign in with Apple + email one-time code. Calls onDone after a successful sign-in. */
export function SignInForm({ onDone }: { onDone?: () => void }) {
  const [apple, setApple] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    appleSignInAvailable().then(setApple).catch(() => setApple(false));
  }, []);

  const run = async (fn: () => Promise<void>, ok?: string, done?: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ text: ok });
      if (done) onDone?.();
    } catch (e) {
      const text = e instanceof Error ? e.message : 'Something went wrong.';
      if (!/cancel/i.test(text)) setMsg({ text, error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={12}
          style={{ height: 50 }}
          onPress={() => run(signInWithApple, undefined, true)}
        />
      ) : null}
      {!codeSent ? (
        <>
          <Field
            label={apple ? 'Or use your email' : 'Email'}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Button
            small
            variant="secondary"
            title="Send me a code"
            disabled={busy || !/.+@.+\..+/.test(email)}
            onPress={() =>
              run(async () => {
                await sendEmailCode(email);
                setCodeSent(true);
              }, 'Check your inbox for a 6-digit code.')
            }
          />
        </>
      ) : (
        <>
          <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" />
          <Row>
            <Button small variant="secondary" title="Back" style={{ flex: 1 }} onPress={() => setCodeSent(false)} />
            <Button
              small
              title="Sign in"
              style={{ flex: 2 }}
              disabled={busy || code.trim().length < 6}
              onPress={() => run(() => verifyEmailCode(email, code), undefined, true)}
            />
          </Row>
        </>
      )}
      {msg ? <Muted style={{ color: msg.error ? colors.red : colors.green }}>{msg.text}</Muted> : null}
    </>
  );
}
