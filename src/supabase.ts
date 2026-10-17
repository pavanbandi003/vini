import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Provider } from '@supabase/supabase-js';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
          flowType: 'pkce',
        },
      })
    : null;

const redirectTo = makeRedirectUri({
  scheme: 'vini',
  path: 'auth/callback',
});

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Authentication is not configured. Add the Supabase URL and publishable key to .env.'
    );
  }

  return supabase;
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await requireSupabase().auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<string> {
  const { data, error } = await requireSupabase().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw error;
  if (data.session) return 'Your account is ready.';
  return 'Check your email and confirm your address before signing in.';
}

export async function sendPasswordReset(email: string): Promise<string> {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) throw error;
  return 'If an account exists for that address, a password reset link is on its way.';
}

export async function updatePassword(password: string) {
  const { error } = await requireSupabase().auth.updateUser({ password });
  if (error) throw error;
}

export async function signInWithProvider(provider: Provider) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: Platform.OS !== 'web',
    },
  });
  if (error) throw error;
  if (!data.url) throw new Error('The identity provider did not return a sign-in URL.');

  if (Platform.OS === 'web') return;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'success' && result.url) {
    await processAuthCallback(result.url);
  }
}

let processingCallback: Promise<void> | undefined;
let lastProcessedCallback = '';

export async function processAuthCallback(url: string) {
  if (processingCallback) return processingCallback;
  if (url === lastProcessedCallback) return;

  processingCallback = (async () => {
    const callback = new URL(url);
    const query = callback.searchParams;
    const fragment = new URLSearchParams(callback.hash.replace(/^#/, ''));
    const description =
      query.get('error_description') ?? fragment.get('error_description');
    const authError = query.get('error') ?? fragment.get('error');
    if (description || authError) {
      throw new Error(
        description ?? authError ?? 'Authentication failed.'
      );
    }

    const code = query.get('code');
    if (code) {
      const { error } = await requireSupabase().auth.exchangeCodeForSession(code);
      if (error) throw error;
      lastProcessedCallback = url;
      return;
    }

    const accessToken = fragment.get('access_token');
    const refreshToken = fragment.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error } = await requireSupabase().auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) throw error;
      lastProcessedCallback = url;
    }
  })();

  try {
    await processingCallback;
  } finally {
    processingCallback = undefined;
  }
}
