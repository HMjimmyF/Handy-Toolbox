const path = require('node:path');
const rspack = require('@rspack/core');

const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const isProduction = mode === 'production';

const sharedResolve = {
  extensions: ['.js', '.jsx', '.json'],
};

const rendererConfig = {
  name: 'renderer',
  mode,
  target: 'web',
  entry: path.resolve(__dirname, 'src/renderer/index.jsx'),
  devtool: isProduction ? false : 'inline-source-map',
  output: {
    path: path.resolve(__dirname, 'dist/renderer'),
    filename: 'assets/[name].[contenthash:8].js',
    assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
    publicPath: './',
    clean: true,
  },
  resolve: sharedResolve,
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: {
                syntax: 'ecmascript',
                jsx: true,
              },
              transform: {
                react: {
                  runtime: 'automatic',
                },
              },
            },
          },
        },
      },
      {
        test: /\.css$/i,
        use: ['style-loader', 'css-loader'],
      },
      {
        test: /\.(png|jpe?g|gif|svg|ico)$/i,
        type: 'asset/resource',
      },
    ],
  },
  plugins: [
    new rspack.HtmlRspackPlugin({
      template: path.resolve(__dirname, 'src/renderer/index.html'),
    }),
    new rspack.DefinePlugin({
      'process.env.NODE_ENV': JSON.stringify(mode),
    }),
  ],
  optimization: {
    minimize: isProduction,
    splitChunks: {
      chunks: 'all',
    },
  },
  performance: {
    hints: false,
  },
};

const mainConfig = {
  name: 'main',
  mode,
  target: 'electron-main',
  entry: path.resolve(__dirname, 'src/main/index.js'),
  devtool: isProduction ? false : 'source-map',
  output: {
    path: path.resolve(__dirname, 'dist/main'),
    filename: 'index.js',
    clean: false,
  },
  resolve: sharedResolve,
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: {
                syntax: 'ecmascript',
              },
            },
          },
        },
      },
    ],
  },
  node: {
    __dirname: false,
    __filename: false,
  },
  optimization: {
    minimize: isProduction,
  },
};

const preloadConfig = {
  name: 'preload',
  mode,
  target: 'electron-preload',
  entry: path.resolve(__dirname, 'src/preload/index.js'),
  devtool: isProduction ? false : 'source-map',
  output: {
    path: path.resolve(__dirname, 'dist/preload'),
    filename: 'index.js',
    libraryTarget: 'commonjs2',
    clean: false,
  },
  resolve: sharedResolve,
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: {
                syntax: 'ecmascript',
              },
            },
          },
        },
      },
    ],
  },
  node: {
    __dirname: false,
  },
  optimization: {
    minimize: isProduction,
  },
};

const pdfWorkerConfig = {
  name: 'pdf-worker',
  mode,
  target: 'node',
  entry: path.resolve(__dirname, 'src/main/services/pdf-parser-worker.js'),
  devtool: isProduction ? false : 'source-map',
  output: {
    path: path.resolve(__dirname, 'dist/worker'),
    filename: 'pdf-parser-worker.js',
    clean: false,
  },
  resolve: sharedResolve,
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: {
                syntax: 'ecmascript',
              },
            },
          },
        },
      },
    ],
  },
  node: {
    __dirname: false,
  },
  optimization: {
    minimize: isProduction,
  },
};

module.exports = [rendererConfig, mainConfig, preloadConfig, pdfWorkerConfig];
