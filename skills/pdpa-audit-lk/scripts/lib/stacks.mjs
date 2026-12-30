// [dependency, label, type]. The first match sets the type, so order matters.
const NODE_STACKS = [
  ['expo', 'Expo', 'mobile app'],
  ['react-native', 'React Native', 'mobile app'],
  ['@capacitor/core', 'Capacitor', 'mobile app'],
  ['electron', 'Electron', 'desktop app'],
  ['@tauri-apps/api', 'Tauri', 'desktop app'],
  ['next', 'Next.js', 'web app'],
  ['nuxt', 'Nuxt', 'web app'],
  ['@remix-run/react', 'Remix', 'web app'],
  ['@sveltejs/kit', 'SvelteKit', 'web app'],
  ['astro', 'Astro', 'web app'],
  ['gatsby', 'Gatsby', 'web app'],
  ['@angular/core', 'Angular', 'web app'],
  ['@nestjs/core', 'NestJS', 'API'],
  ['express', 'Express', 'API'],
  ['fastify', 'Fastify', 'API'],
  ['koa', 'Koa', 'API'],
  ['hono', 'Hono', 'API'],
  ['@hapi/hapi', 'hapi', 'API'],
  ['@apollo/server', 'Apollo Server', 'API'],
  ['firebase-functions', 'Firebase Functions', 'functions'],
  ['wrangler', 'Cloudflare Workers', 'worker'],
  ['bullmq', 'BullMQ', 'worker'],
  ['react-scripts', 'Create React App', 'web app'],
  ['vite', 'Vite', 'web app'],
];

const PYTHON_STACKS = [
  ['django', 'Django', 'web app or API'],
  ['fastapi', 'FastAPI', 'API'],
  ['flask', 'Flask', 'web app or API'],
  ['celery', 'Celery', 'worker'],
];

const collect = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

function matchStacks(table, dependencies) {
  const names = new Set(dependencies.map((name) => name.toLowerCase()));
  return table.filter(([dependency]) => names.has(dependency));
}

function describe(matches, fallbackStack, fallbackKind, fallbackType) {
  if (matches.length === 0) return { kind: fallbackKind, type: fallbackType, stack: [fallbackStack] };
  return { kind: 'app', type: matches[0][2], stack: [...new Set(matches.map((match) => match[1]))] };
}

function parseNode(text, files) {
  const manifest = JSON.parse(text);
  const versions = { ...manifest.peerDependencies, ...manifest.optionalDependencies, ...manifest.devDependencies, ...manifest.dependencies };
  // A library lists its host framework as a peer dependency, so peers do not decide the type.
  const own = Object.keys({ ...manifest.devDependencies, ...manifest.dependencies });
  const isWorkspace = Boolean(manifest.workspaces) || ['pnpm-workspace.yaml', 'lerna.json', 'turbo.json', 'nx.json'].some((name) => files.has(name));
  let matches = matchStacks(NODE_STACKS, own);
  // Build tools are common in libraries and workspace roots. An app also has a page to serve.
  if (matches.length > 0 && matches.every(([dependency]) => dependency === 'vite') && !files.has('index.html')) matches = [];
  const fallback = isWorkspace ? ['workspace', 'workspace root'] : ['library', manifest.bin ? 'command-line tool' : 'library or script'];
  const peers = new Set(Object.keys(manifest.peerDependencies ?? {}));
  if (matches.length > 0 && matches.every(([dependency]) => peers.has(dependency))) matches = [];
  return {
    ...describe(matches, 'Node.js', ...fallback),
    name: manifest.name,
    dependencies: Object.keys(versions),
    versions,
  };
}

function parsePython(text) {
  // Python treats langchain_openai and langchain-openai as the same package.
  const dependencies = [
    ...collect(text, /^\s*([A-Za-z][\w.-]*)\s*(?:\[[^\]]*\])?\s*(?:[=<>~!;]|$)/gm),
    ...collect(text, /["']([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*(?:[=<>~!;][^"']*)?["']/g),
  ].map((name) => name.replace(/[-_.]+/g, '-'));
  return { ...describe(matchStacks(PYTHON_STACKS, dependencies), 'Python', 'library', 'library or script'), dependencies, pythonDependencies: dependencies };
}

function parseFlutter(text, files, children) {
  const section = text.split(/^(?:dependencies|dev_dependencies):\s*$/m).slice(1).join('\n');
  const dependencies = collect(section, /^ {2}([a-z_0-9]+):/gm);
  const isApp = ['android', 'ios', 'web', 'macos', 'windows', 'linux'].some((name) => children.has(name));
  const isFlutter = dependencies.includes('flutter');
  return {
    kind: isApp ? 'app' : 'library',
    type: isApp ? 'mobile app' : 'library or script',
    stack: [isFlutter ? 'Flutter' : 'Dart'],
    name: text.match(/^name:\s*([\w-]+)/m)?.[1],
    dependencies,
  };
}

function parseGradle(text) {
  const dependencies = collect(text, /["']([\w.-]+:[\w.-]+)(?::[^"']*)?["']/g);
  // "apply false" only declares a plugin version for submodules.
  const applied = text.split('\n').filter((line) => !/apply\s+false|classpath/.test(line)).join('\n');
  if (/com\.android\.application|libs\.plugins\.android\.application/.test(applied)) {
    return { kind: 'app', type: 'mobile app', stack: ['Android'], dependencies };
  }
  if (/id\W+org\.springframework\.boot|libs\.plugins\.spring\.boot/.test(applied)) return { kind: 'app', type: 'API', stack: ['Spring Boot'], dependencies };
  return { kind: 'library', type: 'library or script', stack: ['Gradle'], dependencies };
}

function parseMaven(text) {
  const dependencies = collect(text, /<artifactId>([^<]+)<\/artifactId>/g);
  if (/<modules>/.test(text)) return { kind: 'workspace', type: 'workspace root', stack: ['Maven'], dependencies };
  const isApp = /spring-boot-maven-plugin|<packaging>war</.test(text);
  return { kind: isApp ? 'app' : 'library', type: isApp ? 'web app or API' : 'library or script', stack: [isApp ? 'Java' : 'Maven'], dependencies };
}

function parseGo(text) {
  return { kind: 'app', type: 'API or service', stack: ['Go'], name: text.match(/^module\s+(\S+)/m)?.[1], dependencies: collect(text, /^\s*(?:require\s+)?([\w.-]+\.[a-z]+\/\S+)\s+v/gm) };
}

function parseCargo(text, files, children) {
  const dependencies = collect(text, /^([A-Za-z][\w-]*)\s*=/gm);
  if (/^\[workspace\]/m.test(text) && !/^\[package\]/m.test(text)) return { kind: 'workspace', type: 'workspace root', stack: ['Rust'], dependencies };
  return { kind: children.has('src') ? 'app' : 'library', type: 'service or library', stack: ['Rust'], dependencies };
}

function parseRuby(text) {
  const dependencies = collect(text, /^\s*gem\s+["']([^"']+)["']/gm);
  const isRails = dependencies.includes('rails');
  return { kind: isRails ? 'app' : 'library', type: isRails ? 'web app or API' : 'library or script', stack: [isRails ? 'Ruby on Rails' : 'Ruby'], dependencies };
}

function parseComposer(text) {
  const manifest = JSON.parse(text);
  const dependencies = Object.keys({ ...manifest['require-dev'], ...manifest.require });
  const isLaravel = dependencies.includes('laravel/framework');
  return { kind: isLaravel ? 'app' : 'library', type: isLaravel ? 'web app or API' : 'library or script', stack: [isLaravel ? 'Laravel' : 'PHP'], name: manifest.name, dependencies };
}

function parseDotnet(text) {
  const dependencies = collect(text, /<PackageReference\s+Include="([^"]+)"/g);
  const isWeb = /Microsoft\.NET\.Sdk\.Web/.test(text);
  const isApp = isWeb || /<OutputType>\s*(Win)?Exe/i.test(text);
  return { kind: isApp ? 'app' : 'library', type: isWeb ? 'web app or API' : isApp ? 'desktop app or tool' : 'library or script', stack: ['.NET'], dependencies };
}

function parsePodfile(text) {
  return { kind: 'app', type: 'mobile app', stack: ['iOS'], dependencies: collect(text, /^\s*pod\s+["']([^"']+)["']/gm) };
}

const fixed = (kind, type, stack) => () => ({ kind, type, stack: [stack], dependencies: [] });

export const MANIFESTS = [
  [/^package\.json$/, parseNode],
  [/^pubspec\.yaml$/, parseFlutter],
  [/^(requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|setup\.py)$/, parsePython],
  [/^build\.gradle(\.kts)?$/, parseGradle],
  [/^settings\.gradle(\.kts)?$/, fixed('workspace', 'workspace root', 'Gradle')],
  [/^pom\.xml$/, parseMaven],
  [/^go\.mod$/, parseGo],
  [/^Cargo\.toml$/, parseCargo],
  [/^Gemfile$/, parseRuby],
  [/^composer\.json$/, parseComposer],
  [/\.(cs|fs|vb)proj$/, parseDotnet],
  [/^Podfile$/, parsePodfile],
  [/^Package\.swift$/, fixed('library', 'library or script', 'Swift')],
  [/^main\.tf$/, fixed('infrastructure', 'infrastructure', 'Terraform')],
];

export const findParser = (name) => MANIFESTS.find(([pattern]) => pattern.test(name))?.[1];
