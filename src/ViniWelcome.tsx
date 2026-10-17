import React, { useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  onEmailSignIn?: (
    email: string,
    password: string
  ) => Promise<void>;
  onSignUp?: (email: string, password: string) => Promise<string | void>;
  onGoogleSignIn?: () => Promise<void>;
  onAppleSignIn?: () => Promise<void>;
  onForgotPassword?: (email: string) => Promise<string | void>;
  onPasswordRecovery?: (password: string) => Promise<void>;
  passwordRecovery?: boolean;
  initialMessage?: string;
  onExplore?: () => void;
};

const BLUE = '#0879FF';
const MUTED = '#A5AEBE';

// Placeholder Earth photograph; replace with your own licensed artwork.
const EARTH =
  'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=1200&q=85';

const slides = [
  {
    category: 'Science',
    title: 'A bigger picture of our world.',
    text: 'Explore space, discovery, and the ideas shaping tomorrow.',
    icon: 'planet-outline',
  },
  {
    category: 'Technology',
    title: 'Understand what comes next.',
    text: 'Get the context behind technology and the changes it brings.',
    icon: 'hardware-chip-outline',
  },
  {
    category: 'Local',
    title: 'Closer to what matters.',
    text: 'Discover the stories and conversations around your community.',
    icon: 'location-outline',
  },
] as const;

export default function ViniWelcome({
  onEmailSignIn,
  onPasswordRecovery,
  onGoogleSignIn,
  onAppleSignIn,
  onForgotPassword,
  onSignUp,
  passwordRecovery = false,
  initialMessage,
  onExplore,
}: Props) {
  const [selectedScreen, setSelectedScreen] = useState<
    'welcome' | 'login' | 'signup' | 'forgot' | 'recovery'
  >('welcome');
  const screen = passwordRecovery ? 'recovery' : selectedScreen;
  const [slide, setSlide] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(initialMessage ?? '');
  const [showInitialMessage, setShowInitialMessage] = useState(true);

  const story = slides[slide];

  const visibleMessage =
    message || (showInitialMessage ? initialMessage : '');

  function unavailable() {
    setError('Connect your authentication service to enable this option.');
  }

  async function authenticate(
    action?: () => Promise<string | void>
  ) {
    if (busy) return;
    if (!action) {
      unavailable();
      return;
    }

    setError('');
    setMessage('');
    setShowInitialMessage(false);
    setBusy(true);

    try {
      setMessage((await action()) ?? '');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Authentication failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  function submitEmail() {
    const cleanEmail = email.trim();

    if (screen === 'recovery') {
      if (password.length < 8) {
        setError('Use a password with at least 8 characters.');
        return;
      }

      if (password !== confirmPassword) {
        setError('The passwords do not match.');
        return;
      }

      authenticate(
        onPasswordRecovery
          ? async () => {
              await onPasswordRecovery(password);
              return 'Your password has been updated.';
            }
          : undefined
      );
      return;
    }

    if (screen === 'forgot') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      authenticate(
        onForgotPassword
          ? () => onForgotPassword(cleanEmail)
          : undefined
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length < (screen === 'signup' ? 8 : 1)) {
      setError(
        screen === 'signup'
          ? 'Use a password with at least 8 characters.'
          : 'Enter your password.'
      );
      return;
    }

    if (screen === 'signup' && password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    if (screen === 'signup') {
      authenticate(
        onSignUp
          ? () => onSignUp(cleanEmail, password)
          : undefined
      );
    } else {
      authenticate(
        onEmailSignIn
          ? async () => {
              await onEmailSignIn(cleanEmail, password);
            }
          : undefined
      );
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.page}>
            {screen !== 'welcome' && !passwordRecovery && (
              <Pressable
                accessibilityLabel="Back to welcome"
                style={styles.back}
                onPress={() => {
                  setError('');
                  setMessage('');
                  setSelectedScreen('welcome');
                }}
              >
                <Ionicons
                  name="arrow-back"
                  size={24}
                  color="white"
                />
              </Pressable>
            )}

            <Text style={styles.logo}>
              Vini<Text style={{ color: BLUE }}>.</Text>
            </Text>

            <Text style={styles.tagline}>
              Swipe Into{' '}
              <Text style={{ color: '#7DD6FF' }}>
                What’s Happening.
              </Text>
            </Text>

            <Text style={styles.subtitle}>
              Read <Text style={styles.blue}>•</Text> Listen{' '}
              <Text style={styles.blue}>•</Text> Stay Informed
            </Text>

            <ImageBackground
              source={{ uri: EARTH }}
              style={[
                styles.earth,
                { height: screen === 'welcome' ? 240 : 180 },
              ]}
              imageStyle={{ opacity: 0.85 }}
              resizeMode="cover"
            >
              <LinearGradient
                colors={[
                  '#02060B',
                  'transparent',
                  'transparent',
                  '#02060B',
                ]}
                locations={[0, 0.25, 0.65, 1]}
                style={StyleSheet.absoluteFill}
              />
            </ImageBackground>

            {screen === 'welcome' ? (
              <>
                <View style={styles.cardStack}>
                  <View style={styles.leftCard} />
                  <View style={styles.rightCard} />

                  <LinearGradient
                    colors={['#143D63', '#0B1521', '#080E16']}
                    style={styles.card}
                  >
                    <View style={styles.row}>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {story.category}
                        </Text>
                      </View>

                      <Ionicons
                        name="bookmark-outline"
                        size={22}
                        color="white"
                      />
                    </View>

                    <View style={styles.cardArt}>
                      <Ionicons
                        name={story.icon}
                        size={88}
                        color="#8EDBFF"
                      />
                    </View>

                    <Text style={styles.cardTitle}>
                      {story.title}
                    </Text>

                    <Text style={styles.cardText}>
                      {story.text}
                    </Text>

                    <Text style={styles.previewLabel}>
                      FEATURE PREVIEW
                    </Text>

                    <View style={styles.cardFooter}>
                      <Ionicons
                        name="headset-outline"
                        size={18}
                        color={MUTED}
                      />
                      <Text style={styles.small}>
                        Read. Listen. Understand.
                      </Text>
                    </View>
                  </LinearGradient>
                </View>

                <View style={styles.dots}>
                  {slides.map((_, index) => (
                    <Pressable
                      key={index}
                      accessibilityLabel={`Preview ${index + 1}`}
                      accessibilityState={{
                        selected: slide === index,
                      }}
                      onPress={() => setSlide(index)}
                      style={styles.dotHit}
                    >
                      <View
                        style={[
                          styles.dot,
                          slide === index && {
                            backgroundColor: BLUE,
                          },
                        ]}
                      />
                    </Pressable>
                  ))}
                </View>

                <View style={styles.welcomeFooter}>
                  <Text style={styles.footerCopy}>
                    Your world. A swipe away.
                  </Text>

                  <Pressable
                    accessibilityLabel="Continue to sign in"
                    style={styles.next}
                    onPress={() => setSelectedScreen('login')}
                  >
                    <Ionicons
                      name="arrow-forward"
                      size={30}
                      color="white"
                    />
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={styles.form}>
                <Text selectable={false} style={styles.formTitle}>
                  {screen === 'signup'
                    ? 'Create your account'
                    : screen === 'forgot'
                      ? 'Reset your password'
                      : screen === 'recovery'
                        ? 'Choose a new password'
                        : 'Welcome back'}
                </Text>

                {(screen === 'login' || screen === 'signup') && (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Continue with Google"
                      disabled={busy}
                      style={styles.socialButton}
                      onPress={() => authenticate(onGoogleSignIn)}
                    >
                      <Ionicons name="logo-google" color="white" size={25} />
                      <Text selectable={false} style={styles.buttonText}>
                        Continue with Google
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Continue with Apple"
                      disabled={busy}
                      style={styles.socialButton}
                      onPress={() => authenticate(onAppleSignIn)}
                    >
                      <Ionicons name="logo-apple" color="white" size={28} />
                      <Text selectable={false} style={styles.buttonText}>
                        Continue with Apple
                      </Text>
                    </Pressable>

                    <View style={styles.divider}>
                      <View style={styles.line} />
                      <Text style={styles.or}>OR</Text>
                      <View style={styles.line} />
                    </View>
                  </>
                )}

                {screen !== 'recovery' && (
                  <View style={styles.inputRow}>
                    <Ionicons name="mail-outline" color="white" size={22} />
                    <TextInput
                      accessibilityLabel="Email address"
                      placeholder="Email address"
                      placeholderTextColor="#8791A1"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      style={styles.input}
                      editable={!busy}
                    />
                  </View>
                )}

                {(screen === 'login' || screen === 'signup' || screen === 'recovery') && (
                  <View style={styles.inputRow}>
                    <Ionicons name="lock-closed-outline" color="white" size={22} />
                    <TextInput
                      accessibilityLabel={
                        screen === 'login' ? 'Password' : 'New password'
                      }
                      placeholder={
                        screen === 'login' ? 'Password' : 'New password'
                      }
                      placeholderTextColor="#8791A1"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete={
                        screen === 'login' ? 'current-password' : 'new-password'
                      }
                      style={styles.input}
                      editable={!busy}
                      onSubmitEditing={submitEmail}
                    />
                    <Pressable
                      accessibilityLabel={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      hitSlop={10}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                        color="white"
                        size={23}
                      />
                    </Pressable>
                  </View>
                )}

                {(screen === 'signup' || screen === 'recovery') && (
                  <View style={styles.inputRow}>
                    <Ionicons name="lock-closed-outline" color="white" size={22} />
                    <TextInput
                      accessibilityLabel="Confirm password"
                      placeholder="Confirm password"
                      placeholderTextColor="#8791A1"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      style={styles.input}
                      editable={!busy}
                      onSubmitEditing={submitEmail}
                    />
                  </View>
                )}

                {screen === 'login' && (
                  <Pressable
                    disabled={busy}
                    style={styles.forgot}
                    onPress={() => {
                      setError('');
                      setMessage('');
                      setSelectedScreen('forgot');
                    }}
                  >
                    <Text style={styles.link}>Forgot password?</Text>
                  </Pressable>
                )}

                {!!error && (
                  <Text
                    accessibilityRole="alert"
                    style={styles.error}
                  >
                    {error}
                  </Text>
                )}
                {!!visibleMessage && (
                  <Text accessibilityRole="alert" style={styles.message}>
                    {visibleMessage}
                  </Text>
                )}

                <Pressable
                  disabled={busy}
                  style={[
                    styles.signIn,
                    busy && { opacity: 0.65 },
                  ]}
                  onPress={submitEmail}
                >
                  {busy ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.signInText}>
                      {screen === 'signup'
                        ? 'Create Account'
                        : screen === 'forgot'
                          ? 'Send Reset Link'
                          : screen === 'recovery'
                            ? 'Update Password'
                            : 'Sign In'}
                    </Text>
                  )}
                </Pressable>

                {(screen === 'login' || screen === 'signup') && (
                  <View style={styles.signup}>
                    <Text style={styles.small}>
                      {screen === 'login'
                        ? 'Don’t have an account?'
                        : 'Already have an account?'}
                    </Text>
                    <Pressable
                      disabled={busy}
                      onPress={() => {
                        setError('');
                        setMessage('');
                        setConfirmPassword('');
                        setSelectedScreen(
                          screen === 'login' ? 'signup' : 'login'
                        );
                      }}
                    >
                      <Text style={styles.link}>
                        {screen === 'login' ? 'Sign Up' : 'Sign In'}
                      </Text>
                    </Pressable>
                  </View>
                )}

                {onExplore && (
                  <Pressable
                    disabled={busy}
                    onPress={onExplore}
                    style={styles.explore}
                  >
                    <Text style={styles.small}>
                      Explore without signing in →
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#02060B' },
  content: { flexGrow: 1, alignItems: 'center' },
  page: {
    width: '100%',
    maxWidth: 480,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 28,
  },
  back: { padding: 8, alignSelf: 'flex-start' },
  logo: {
    color: 'white',
    fontSize: 76,
    fontWeight: '800',
    letterSpacing: -4,
    textAlign: 'center',
  },
  tagline: {
    color: 'white',
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2,
  },
  subtitle: {
    color: MUTED,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  blue: { color: '#6DAEFF' },
  earth: { marginHorizontal: -24, marginTop: 6 },
  cardStack: { marginTop: -65, paddingHorizontal: 18 },
  leftCard: {
    position: 'absolute',
    left: 0,
    top: 40,
    bottom: 15,
    width: '80%',
    borderRadius: 24,
    backgroundColor: '#101E30',
    borderWidth: 1,
    borderColor: '#34465B',
    transform: [{ rotate: '-8deg' }],
  },
  rightCard: {
    position: 'absolute',
    right: 0,
    top: 40,
    bottom: 15,
    width: '80%',
    borderRadius: 24,
    backgroundColor: '#101E30',
    borderWidth: 1,
    borderColor: '#34465B',
    transform: [{ rotate: '8deg' }],
  },
  card: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#65778C',
    transform: [{ rotate: '-3deg' }],
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: { color: 'white', fontSize: 12, fontWeight: '600' },
  cardArt: {
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    color: 'white',
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  cardText: {
    color: '#BBC5D3',
    fontSize: 15,
    lineHeight: 23,
    marginTop: 12,
  },
  previewLabel: {
    color: '#7F91A8',
    fontSize: 9,
    letterSpacing: 1.5,
    marginTop: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 15,
  },
  small: { color: MUTED, fontSize: 14 },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 25,
  },
  dotHit: { padding: 10 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#293341',
  },
  welcomeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 12,
  },
  footerCopy: { color: '#C0C7D1', fontSize: 15, flex: 1 },
  next: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { marginTop: -12, gap: 12 },
  formTitle: {
    color: 'white',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  socialButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 17,
    backgroundColor: '#101720',
    borderWidth: 1,
    borderColor: '#34404F',
    borderRadius: 15,
    paddingHorizontal: 14,
  },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '500' },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginVertical: 8,
  },
  line: { flex: 1, height: 1, backgroundColor: '#35404D' },
  or: { color: '#D2D8E0', fontSize: 12 },
  inputRow: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderWidth: 1,
    borderColor: '#34404F',
    backgroundColor: '#0C131C',
    borderRadius: 15,
    paddingHorizontal: 17,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: 'white',
    fontSize: 16,
    paddingVertical: 16,
  },
  forgot: { alignSelf: 'flex-end', paddingVertical: 5 },
  link: { color: '#2796FF', fontSize: 15 },
  error: { color: '#FFACAC', fontSize: 13, lineHeight: 20 },
  message: { color: '#9DE6B2', fontSize: 13, lineHeight: 20 },
  signIn: {
    minHeight: 60,
    backgroundColor: BLUE,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  signInText: { color: 'white', fontSize: 19, fontWeight: '600' },
  signup: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  explore: { alignItems: 'center', paddingVertical: 15 },
});