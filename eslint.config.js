// eslint.config.js
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-plugin-prettier';
import eslintConfigPrettier from 'eslint-config-prettier';

export default [
  // 1. Базовые рекомендации ESLint
  eslint.configs.recommended,

  // 2. Рекомендации для TypeScript
  ...tseslint.configs.recommended,

  // 3. Правило Prettier: запускает Prettier как правило ESLint
  {
    plugins: {
      prettier,
    },
    rules: {
      'prettier/prettier': 'error',
    },
  },

  // 4. Отключаем правила, конфликтующие с Prettier (обязательно!)
  eslintConfigPrettier,

  // 5. Настройки для всего проекта
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
  },

  // 6. Только для .ts файлов (опционально: можно уточнить правила)
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        sourceType: 'module',
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', {argsIgnorePattern: '^_'}],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
];
