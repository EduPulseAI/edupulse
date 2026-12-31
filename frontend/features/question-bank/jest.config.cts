module.exports = {
  displayName: 'question-bank',
  preset: '../../jest.preset.js',
  transform: {
    '^(?!.*\\.(js|jsx|ts|tsx|css|json)$)': '@nx/react/plugins/jest',
    '^.+\\.[tj]sx?$': ['babel-jest', { presets: ['@nx/react/babel'] }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  // The client is published as ES modules only
  transformIgnorePatterns: ['/node_modules/(?!(\\.pnpm/)?@next-feature)'],
  moduleNameMapper: { '^server-only$': '<rootDir>/../../node_modules/server-only/empty.js' },
  coverageDirectory: '../../coverage/features/question-bank',
};
