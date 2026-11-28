import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { appleSignInAvailable, deleteAccount, sendEmailCode, signInWithApple, signOut, verifyEmailCode } from '../lib/auth';
import { useAuth } from '../state/auth';
import { useStore } from '../state/store';
import { Badge, Body, Button, Card, Field, Label, Muted, Row } from './kit';
import { colors, space } from './theme';

export function AccountCard() {
  const { enabled, session, syncStatus, syncError } = useAuth();
  const { reset } = useStore();
  const [apple, setApple] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    appleSignInAvailable().then(setApple).catch(() => setApple(false));
  }, []);

  if (!enabled) return null;

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ text: ok });
    } catch (e) {
      const text = e instanceof Error ? e.message : 'Something went wrong.';
      if (!/cancel/i.test(text)) setMsg({ text, error: true });
    } finally {
      setBusy(false);
    }
  };

  if (session) {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Account</Label>
          <Badge
            text={syncStatus === 'error' ? 'sync error' : syncStatus === 'syncing' ? 'syncing' : 'backed up'}
            color={syncStatus === 'error' ? colors.red : colors.green}
            bg={syncStatus === 'error' ? colors.redSoft : colors.greenSoft}
          />
        </Row>
        <Body>{session.user.email ?? 'Signed in with Apple'}</Body>
        <Muted>Your plan and history are backed up. Health data stays on your phone.</Muted>
        {syncError ? <Muted style={{ color: colors.red }}>{syncError}</Muted> : null}
        <Button small variant="secondary" title="Sign out" disabled={busy} onPress={() => run(signOut)} />
        {confirmDelete ? (
          <View style={{ gap: space.sm }}>
            <Muted>This permanently deletes your account and cloud data. Data on this phone is cleared too.</Muted>
            <Row>
              <Button small variant="secondary" title="Cancel" style={{ flex: 1 }} onPress={() => setConfirmDelete(false)} />
              <Button
                small
                variant="danger"
                title="Delete account"
                style={{ flex: 1 }}
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    await deleteAccount();
                    reset();
                  })
                }
              />
            </Row>
          </View>
        ) : (
          <Button small variant="ghost" title="Delete account" onPress={() => setConfirmDelete(true)} />
        )}
        {msg ? <Muted style={{ color: msg.error ? colors.red : colors.green }}>{msg.text}</Muted> : null}
      </Card>
    );
  }

  return (
    <Card>
      <Label>Account</Label>
      <Muted>Optional. Back up your plan and get it back on a new phone. Health data never leaves your phone.</Muted>
      {apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={12}
          style={{ height: 46 }}
          onPress={() => run(signInWithApple)}
        />
      ) : null}
      {!codeSent ? (
        <>
          <Field
            label="Or use your email"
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
            onPress={() => run(async () => {
              await sendEmailCode(email);
              setCodeSent(true);
            }, 'Check your inbox for a 6-digit code.')}
          />
        </>
      ) : (
        <>
          <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" />
          <Row>
            <Button small variant="secondary" title="Back" style={{ flex: 1 }} onPress={() => setCodeSent(false)} />
            <Button small title="Sign in" style={{ flex: 2 }} disabled={busy || code.trim().length < 6} onPress={() => run(() => verifyEmailCode(email, code))} />
          </Row>
        </>
      )}
      {msg ? <Muted style={{ color: msg.error ? colors.red : colors.green }}>{msg.text}</Muted> : null}
    </Card>
  );
}
