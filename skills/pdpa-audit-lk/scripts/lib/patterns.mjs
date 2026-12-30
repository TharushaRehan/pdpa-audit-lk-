// Matched against dependency names from every package ecosystem.
export const SERVICE_PACKAGES = [
  [/supabase/i, 'Supabase', 'backend'],
  [/firebase|crashlytics/i, 'Firebase', 'backend'],
  [/^(@aws-sdk\/|aws-sdk|aws-amplify|boto3|@aws-amplify\/)|amazonaws/i, 'Amazon Web Services', 'cloud'],
  [/^@google-cloud\/|^google-cloud-/i, 'Google Cloud', 'cloud'],
  [/^@azure\/|^azure-|^Azure\./, 'Microsoft Azure', 'cloud'],
  [/cloudinary/i, 'Cloudinary', 'storage'],
  [/sentry/i, 'Sentry', 'monitoring'],
  [/bugsnag/i, 'Bugsnag', 'monitoring'],
  [/datadog|^dd-trace$/i, 'Datadog', 'monitoring'],
  [/newrelic|new-relic/i, 'New Relic', 'monitoring'],
  [/logrocket/i, 'LogRocket', 'monitoring'],
  [/google-analytics|react-ga|gtag|google-tag-manager/i, 'Google Analytics', 'analytics'],
  [/mixpanel/i, 'Mixpanel', 'analytics'],
  [/amplitude/i, 'Amplitude', 'analytics'],
  [/posthog/i, 'PostHog', 'analytics'],
  [/^@segment\/|analytics-node|segment-analytics/i, 'Segment', 'analytics'],
  [/hotjar/i, 'Hotjar', 'analytics'],
  [/microsoft-clarity|clarity-js|^@microsoft\/react-native-clarity/i, 'Microsoft Clarity', 'analytics'],
  [/^@vercel\/(analytics|speed-insights)/i, 'Vercel Analytics', 'analytics'],
  [/appsflyer/i, 'AppsFlyer', 'attribution'],
  [/react-native-adjust|adjust_sdk/i, 'Adjust', 'attribution'],
  [/react-native-branch|flutter_branch_sdk/i, 'Branch', 'attribution'],
  [/google-mobile-ads|admob/i, 'Google AdMob', 'advertising'],
  [/fbsdk|facebook-(sdk|login|android-sdk|core|share)|flutter_facebook|(react|passport)-facebook/i, 'Meta', 'advertising or sign-in'],
  [/google-signin|google_sign_in|google-auth/i, 'Google Sign-In', 'sign-in'],
  [/auth0/i, 'Auth0', 'sign-in'],
  [/clerk/i, 'Clerk', 'sign-in'],
  [/okta/i, 'Okta', 'sign-in'],
  [/stripe/i, 'Stripe', 'payments'],
  [/paypal/i, 'PayPal', 'payments'],
  [/payhere/i, 'PayHere', 'payments'],
  [/revenuecat|purchases_flutter|react-native-purchases/i, 'RevenueCat', 'payments'],
  [/onesignal/i, 'OneSignal', 'messaging'],
  [/^expo-notifications$|expo-server-sdk/i, 'Expo push service', 'messaging'],
  [/^expo-updates$/i, 'Expo Updates', 'app updates'],
  [/^expo-(insights|observe)$/i, 'Expo Insights or Observe', 'analytics'],
  [/twilio/i, 'Twilio', 'messaging'],
  [/sendgrid/i, 'SendGrid', 'email'],
  [/^resend$/i, 'Resend', 'email'],
  [/mailchimp|mandrill/i, 'Mailchimp', 'email'],
  [/mailgun/i, 'Mailgun', 'email'],
  [/postmark/i, 'Postmark', 'email'],
  [/nodemailer/i, 'SMTP provider (Nodemailer)', 'email'],
  [/intercom/i, 'Intercom', 'support'],
  [/zendesk/i, 'Zendesk', 'support'],
  [/crisp-/i, 'Crisp', 'support'],
  [/^openai$|@ai-sdk\/openai|^@?langchain[-/]openai$/i, 'OpenAI', 'AI'],
  [/^@anthropic-ai\/|^anthropic$|@ai-sdk\/anthropic|^@?langchain[-/]anthropic$/i, 'Anthropic', 'AI'],
  [/generative-ai|^@google\/genai|^@ai-sdk\/google$|^@?langchain[-/]google-genai$/i, 'Google Gemini', 'AI'],
  [/^@ai-sdk\/google-vertex$|^@?langchain[-/]google-vertexai$/i, 'Google Cloud', 'AI'],
  [/^(@mistralai\/)?mistralai$|^@ai-sdk\/mistral$|^@?langchain[-/]mistralai$/i, 'Mistral AI', 'AI'],
  [/^groq-sdk$|^@ai-sdk\/groq$|^@?langchain[-/]groq$/i, 'Groq', 'AI'],
  [/^cohere-ai$|^@ai-sdk\/cohere$|^@?langchain[-/]cohere$/i, 'Cohere', 'AI'],
  [/^@huggingface\/inference$|^huggingface-hub$|^@ai-sdk\/huggingface$/i, 'Hugging Face', 'AI'],
  [/^replicate$|^@ai-sdk\/replicate$/i, 'Replicate', 'AI'],
  [/^together-ai$|^@ai-sdk\/togetherai$/i, 'Together AI', 'AI'],
  [/^@openrouter\//i, 'OpenRouter', 'AI'],
  [/^(@elevenlabs\/.+|elevenlabs|@ai-sdk\/elevenlabs)$/i, 'ElevenLabs', 'AI'],
  [/^(@langfuse\/.+|langfuse)$/i, 'Langfuse', 'AI monitoring'],
  [/^langsmith$/i, 'LangSmith', 'AI monitoring'],
  [/mapbox/i, 'Mapbox', 'maps'],
  [/react-native-maps|google_maps|googlemaps/i, 'Maps provider', 'maps'],
  [/algolia/i, 'Algolia', 'search'],
  [/pusher/i, 'Pusher', 'realtime'],
  [/^ably/i, 'Ably', 'realtime'],
  [/^(pg|postgres|psycopg2?(-binary)?|asyncpg|postgresql|Npgsql)$/i, 'PostgreSQL', 'database'],
  [/^(mysql2?|pymysql|mysqlclient|mysql-connector-.*)$/i, 'MySQL', 'database'],
  [/^(mongoose|mongodb|pymongo)$|mongo-driver/i, 'MongoDB', 'database'],
  [/^(redis|ioredis)$|^@upstash\/redis$/i, 'Redis', 'database'],
];

// Matched only against Python dependencies. On npm these names belong to unrelated packages.
export const PYTHON_SERVICE_PACKAGES = [
  [/^cohere$/i, 'Cohere', 'AI'],
  [/^groq$/i, 'Groq', 'AI'],
  [/^together$/i, 'Together AI', 'AI'],
];

// Matched against the end of a hostname.
export const SERVICE_HOSTS = [
  ['supabase.co', 'Supabase'],
  ['supabase.in', 'Supabase'],
  ['firebaseio.com', 'Firebase'],
  ['firebaseapp.com', 'Firebase'],
  ['firebasestorage.app', 'Firebase'],
  ['cloudfunctions.net', 'Google Cloud'],
  ['run.app', 'Google Cloud'],
  ['amazonaws.com', 'Amazon Web Services'],
  ['cloudfront.net', 'Amazon Web Services'],
  ['azurewebsites.net', 'Microsoft Azure'],
  ['windows.net', 'Microsoft Azure'],
  ['sentry.io', 'Sentry'],
  ['googletagmanager.com', 'Google Analytics'],
  ['google-analytics.com', 'Google Analytics'],
  ['maps.googleapis.com', 'Google Maps'],
  ['generativelanguage.googleapis.com', 'Google Gemini'],
  ['fcm.googleapis.com', 'Firebase'],
  ['fonts.googleapis.com', 'Google Fonts'],
  ['fonts.gstatic.com', 'Google Fonts'],
  ['googleapis.com', 'Google APIs'],
  ['facebook.com', 'Meta'],
  ['facebook.net', 'Meta'],
  ['stripe.com', 'Stripe'],
  ['paypal.com', 'PayPal'],
  ['payhere.lk', 'PayHere'],
  ['revenuecat.com', 'RevenueCat'],
  ['mixpanel.com', 'Mixpanel'],
  ['amplitude.com', 'Amplitude'],
  ['posthog.com', 'PostHog'],
  ['hotjar.com', 'Hotjar'],
  ['clarity.ms', 'Microsoft Clarity'],
  ['onesignal.com', 'OneSignal'],
  ['exp.host', 'Expo push service'],
  ['expo.dev', 'Expo'],
  ['twilio.com', 'Twilio'],
  ['sendgrid.com', 'SendGrid'],
  ['resend.com', 'Resend'],
  ['mailgun.net', 'Mailgun'],
  ['intercom.io', 'Intercom'],
  ['zendesk.com', 'Zendesk'],
  ['slack.com', 'Slack'],
  ['api.telegram.org', 'Telegram'],
  ['openai.com', 'OpenAI'],
  ['anthropic.com', 'Anthropic'],
  ['mistral.ai', 'Mistral AI'],
  ['groq.com', 'Groq'],
  ['cohere.com', 'Cohere'],
  ['huggingface.co', 'Hugging Face'],
  ['replicate.com', 'Replicate'],
  ['together.xyz', 'Together AI'],
  ['openrouter.ai', 'OpenRouter'],
  ['elevenlabs.io', 'ElevenLabs'],
  ['langfuse.com', 'Langfuse'],
  ['smith.langchain.com', 'LangSmith'],
  ['mapbox.com', 'Mapbox'],
  ['algolia.net', 'Algolia'],
  ['cloudinary.com', 'Cloudinary'],
  ['auth0.com', 'Auth0'],
];

// Documentation, schema and package hosts, which receive no product data.
export const IGNORED_HOSTS = [
  'pris.ly', 'prisma.io',
  'example.com', 'example.org', 'example.net', 'w3.org', 'schema.org', 'json-schema.org',
  'schemastore.org', 'schemas.android.com', 'schemas.microsoft.com', 'schemas.xmlsoap.org',
  'maven.apache.org', 'apache.org', 'www.apple.com', 'npmjs.com', 'npmjs.org', 'pypi.org',
  'yarnpkg.com', 'github.com', 'githubusercontent.com', 'gitlab.com', 'bitbucket.org',
  'esm.sh', 'deno.land', 'jsr.io', 'gradle.org', 'maven.google.com', 'rubygems.org',
  'packagist.org', 'turbo.build', 'turborepo.com', 'opensource.org', 'creativecommons.org',
  'developer.mozilla.org', 'stackoverflow.com', 'docs.expo.dev', 'reactjs.org', 'react.dev',
  'reactnative.dev', 'nextjs.org', 'biomejs.dev', 'eslint.org', 'typescriptlang.org', 'mui.com',
];

// Sri Lankan NIC numbers. The old format is a two-digit year, the day of the year,
// four digits and V or X. The new one is a four-digit year, the day and five digits.
// 500 is added to the day for women.
const NIC_DAY = '(?!000|500)(?:[0-2]\\d\\d|3[0-5]\\d|36[0-6]|[5-7]\\d\\d|8[0-5]\\d|86[0-6])';
const OLD_NIC = new RegExp(`\\b\\d{2}${NIC_DAY}\\d{4}[VX]\\b`, 'i');
const NEW_NIC = new RegExp(`\\b(?:19|20)\\d{2}${NIC_DAY}\\d{5}\\b`);
// Validation rules in code, such as \d{9}[VvXx] and [0-9]{12}.
const OLD_NIC_RULE = /(?:\\d|\[0-9\])\{9\}\)?[[(](?:\?:)?[vx][vx|,]*[\])]/i;
const NEW_NIC_RULE = /(?:\\d|\[0-9\])\{12\}|\((?:\?:)?19\|20\)(?:\\d|\[0-9\])\{10\}/;
const ID_NAME = /\b(nic|national id|(id|identity) ?(number|no|card))\b/;

// Other numbers, such as timestamps, look like the new format, so it needs a name too.
const hasNicFormat = (line, words) => OLD_NIC.test(line) || OLD_NIC_RULE.test(line)
  || (ID_NAME.test(words) && (NEW_NIC.test(line) || NEW_NIC_RULE.test(line)));

// Matched against identifiers split into lower-case words, so firstName and
// first_name both become "first name". A number joined to a word is marked, so
// address2 becomes "address #2" but the text "address 2" does not. A joined "no"
// becomes "number". A function, if there is one, also gets the original line.
// Hits are hints, not findings.
export const PERSONAL_DATA_TERMS = [
  ['email address', 'contact', /\be ?mails?\b/],
  ['phone number', 'contact', /\b(phone|telephone|msisdn|whatsapp|(phone|mobile|tel|contact)( ?number|no| no(?! [a-z])))\b/],
  ['postal address', 'contact', /\b(street|postal|home|billing|shipping|delivery|residential|permanent|mailing|customer|patient) address\b|\baddress line\b|(?<!\b(ip|ipv #\d|mac|email|wallet|server|memory) )\baddress #[1-3]\b|\bpost ?code\b|\bzip ?code\b/],
  ['name', 'identity', /\b(first|last|full|middle|given|family|display|customer|patient) ?name\b|\bsurname\b|\bname with initials\b/],
  ['username', 'identity', /\buser ?name\b/],
  ['national identity number', 'identity', /\bnic(no|number)?\b(?! #?\d)|\bnational id(entity)?\b|\bssn\b/, hasNicFormat],
  ['passport or driving licence', 'identity', /\bpassport\b|\bdriv(ing|ers?) licen[cs]e\b/],
  ['date of birth or age', 'age', /\bdate ?of ?birth\b|\bdob\b|\bbirth ?(date|day)\b|\bage (group|range)\b|\buser age\b/],
  ['gender', 'identity', /\bgender\b/],
  ['nationality', 'identity', /\bnationality\b/],
  ['marital status', 'identity', /\b(marital|civil) status\b/],
  ['photo', 'identity', /\b(avatar|selfie|profile (photo|picture|pic|image))\b/],
  ['financial data', 'financial', /\b(card number|bank account|account (number|no(?! [a-z]))|iban|salary|credit score)\b/],
  ['location', 'location', /\b(latitude|longitude|lat ?(lng|long?)|geo ?location|gps)\b/],
  ['device or online identifier', 'online identifier', /\b(ip address|device id|advertising id|idfa|gaid|push token|expo push token|fcm token|user agent)\b/],
  ['health data', 'special category', /\b(blood (type|group|pressure)|diagnos[ie]s|medical|allerg(y|ies)|medications?|prescriptions?|patients?|symptoms?|disabilit(y|ies)|pregnan(t|cy))\b/],
  ['racial or ethnic origin', 'special category', /\b(ethnicity|ethnic|caste)\b/],
  ['religion or belief', 'special category', /\b(religion|religious)\b/],
  ['political opinions', 'special category', /\bpolitical (party|opinion|view)s?\b/],
  ['sex life or sexual orientation', 'special category', /\bsexual (orientation|preference)\b/],
  ['biometric data', 'special category', /\b(finger ?print (template|data|scan)|biometrics?|face (embedding|template|recognition)|iris scan)\b/],
  ['genetic data', 'special category', /\b(genetic|genome|dna)\b/],
  ['criminal data', 'special category', /\b(criminal (record|history)|convictions?)\b/],
  ['data about children', 'special category', /\b(guardian|parental consent|child (name|age|id|profile)|student (name|id)|minor consent)\b/],
];

export const SOURCE_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte', '.astro',
  '.py', '.rb', '.php', '.go', '.rs', '.java', '.kt', '.kts', '.swift', '.m', '.mm', '.dart',
  '.cs', '.scala', '.ex', '.exs', '.sql', '.prisma', '.graphql', '.gql', '.proto', '.html',
  '.ejs', '.erb', '.hbs', '.twig', '.cshtml', '.sh',
]);

export const CONFIG_EXTENSIONS = new Set(['.json', '.yml', '.yaml', '.toml', '.xml', '.plist', '.tf', '.properties', '.gradle']);
