// ESLint de shared/, backend/ y web/. Además del estilo, verifica la regla de dependencias de
// Clean Architecture (RNF-15 y CA-20): el dominio y los casos de uso no conocen la infraestructura, la
// interfaz ni los frameworks.
import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const restrict = (files, groups, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group: groups, message }] }] },
})

const FRAMEWORKS = ['fastify', '@fastify/*', '@prisma/*', 'pg', 'zod', 'fflate', '@node-rs/*', 'node:*', 'react', 'react-dom', 'react-router']

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'android/**', 'docs/**', 'backend/storage/**', 'web/public/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023, globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      'no-console': 'off',
    },
  },
  {
    files: ['web/src/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn' },
  },
  // Las reglas comunes de los retos son dominio puro: sin Node, sin navegador y sin bibliotecas.
  restrict(['shared/src/**'], FRAMEWORKS, 'shared/ es dominio puro: no usa frameworks ni Node.'),
  // Backend: el dominio y la aplicación no conocen los adaptadores ni los frameworks.
  restrict(
    ['backend/src/domain/**'],
    ['**/application/**', '**/infrastructure/**', '**/interfaces/**', '**/main/**', ...FRAMEWORKS],
    'El dominio no depende de otras capas ni de frameworks.',
  ),
  restrict(
    ['backend/src/application/**'],
    ['**/infrastructure/**', '**/interfaces/**', '**/main/**', ...FRAMEWORKS],
    'Los casos de uso dependen de puertos, no de adaptadores ni frameworks.',
  ),
  restrict(['backend/src/interfaces/**'], ['**/infrastructure/**', '**/main/**', '@prisma/*'], 'La capa HTTP usa casos de uso, no adaptadores.'),
  // Panel: el dominio y la aplicación no conocen React ni el cliente HTTP; las pantallas no usan el cliente.
  restrict(['web/src/domain/**', 'web/src/application/**'], ['**/ui/**', '**/infrastructure/**', ...FRAMEWORKS], 'Sin React ni HTTP en el dominio y la aplicación del panel.'),
  restrict(['web/src/ui/**'], ['**/infrastructure/**'], 'Las pantallas reciben la API por la raíz de composición (main.tsx).'),
)
