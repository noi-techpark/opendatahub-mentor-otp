// SPDX-FileCopyrightText: 2024 Conveyal <support@conveyal.com>
//
// SPDX-License-Identifier: MIT

const path = require('path')

const { addBeforeLoader, getLoaders, loaderByName } = require('@craco/craco')
const BabelRcPlugin = require('@jackwilsdon/craco-use-babelrc')
const CircularDependencyPlugin = require('circular-dependency-plugin')
const fastRefreshCracoPlugin = require('craco-fast-refresh')
const fs = require('fs-extra')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const MiniCssExtractPlugin = require('mini-css-extract-plugin')
const OptimizeCSSAssetsPlugin = require('optimize-css-assets-webpack-plugin')
const ReactRefreshWebpackPlugin = require('@pmmmwh/react-refresh-webpack-plugin')
const TerserPlugin = require('terser-webpack-plugin')
const webpack = require('webpack')

const findBackwardsCompatibleEnvVar = (varName) => {
  let value = null
  if (!process.env[varName]) {
    value = process.argv.find((arg) => arg.includes(`--env.${varName}`))
    if (value) {
      value = value.split(`--env.${varName}=`)[1] || null
    }
  }
  return value
}

module.exports = {
  style: {
    sass: {
      loaderOptions: {
        // Prefer 'sass' (dart-sass) over 'node-sass' if both packages are installed.
        implementation: require('sass'),
        // Workaround for this bug: https://github.com/webpack-contrib/sass-loader/issues/804
        webpackImporter: false,
      },
    },
  },
  // Babel configuration needs to be provided here and not through .babelrc
  // to also properly apply to the files from the upstream repository
  babel: {
    "plugins": [
        "babel-plugin-add-module-exports",
        "@babel/plugin-proposal-class-properties",
        "babel-plugin-lodash"
    ],
    "presets": [
        "@babel/preset-env",
        "@babel/preset-typescript",
        "@babel/preset-react"
    ],
    "env": {
        "development": {
        "plugins": ["react-refresh/babel"]
        },
        "test": {
        "presets": [["@babel/preset-env", { "targets": { "node": "current" } }]]
        }
    }
  },
  plugins: [{ plugin: fastRefreshCracoPlugin }],
  // This is disabled as it creates a race condition which prevents load
  // See https://github.com/facebook/create-react-app/issues/10315
  // Type checking is done via babel
  typescript: { enableTypeChecking: false },
  /**
   * Webpack can be passed a few environment variables to override the default
   * files used to run this project. The environment variables are CUSTOM_CSS,
   * HTML_FILE, YAML_CONFIG, and JS_CONFIG. For example:
   *
   *    env YAML_CONFIG=/absolute/path/to/config.yml yarn start
   */
  webpack: {
       
    alias: {
        '@otp-react-redux': path.resolve(__dirname, 'lib/vendor/otp-react-redux')
    },
    // eslint-disable-next-line complexity
    configure: function (webpackConfig, { env, paths }) {
        console.log(JSON.stringify(webpackConfig));
      // First, check for env variables passed in the "old" way, and
      // convert them to "proper" env variables
      const backwardsCompatibleEnv = {}
      backwardsCompatibleEnv.YAML_CONFIG =
        findBackwardsCompatibleEnvVar('YAML_CONFIG')
      backwardsCompatibleEnv.JS_CONFIG =
        findBackwardsCompatibleEnvVar('JS_CONFIG')
      backwardsCompatibleEnv.HTML_FILE =
        findBackwardsCompatibleEnvVar('HTML_FILE')
      backwardsCompatibleEnv.CUSTOM_CSS =
        findBackwardsCompatibleEnvVar('CUSTOM_CSS')

      const DEV_ENV = env === 'development'

      // Config items to adjust behavior to match mastarm behavior
      paths.appBuild = webpackConfig.output.path = path.join(__dirname, 'dist')
      paths.appSrc = [path.resolve(__dirname, './lib/app'), path.resolve(__dirname, './lib/vendor/otp-react-redux/lib')]
      paths.appIndexJs = path.resolve(__dirname, './lib/app/main.js')

      // Support YAML
      const yamlLoader = {
        loader: ['json-loader', 'yaml-loader'],
        test: /\.(yml|yaml)$/
      }
      addBeforeLoader(webpackConfig, loaderByName('file-loader'), yamlLoader)

      // Support webfonts (for font awesome)
      const webfontLoader = {
        loader: ['url-loader'],
        test: /\.(svg|eot|woff|woff2|ttf)$/
      }
      addBeforeLoader(webpackConfig, loaderByName('file-loader'), webfontLoader)
      
      // Branding assets
      const imageLoader = {
        test: /\.(ico|svg|png|jpg|jpeg|gif)$/,
        include: path.resolve(__dirname, 'branding'),
        type: 'asset/resource'
      }

      // Support typescript
      const { matches } = getLoaders(
        webpackConfig,
        loaderByName('babel-loader')
      )
      matches.forEach(({ loader }) => {
        loader.test = /\.(js|jsx|ts|tsx)$/
        // ojp-sdk and its ESM dependencies ship ES2020+ syntax (`??`, `?.`)
        // that webpack 4 cannot parse, so they must go through babel too.
        loader.exclude = /node_modules\/(?!(ojp-sdk|ojp-shared-types|fast-xml-parser|strnum)\/)/
      })

      // Gather the CSS, HTML, YAML, and JS override files.
      const CUSTOM_CSS =
        (process.env && process.env.CUSTOM_CSS) ||
        backwardsCompatibleEnv.CUSTOM_CSS ||
        './example.css'
      const HTML_FILE =
        (process.env && process.env.HTML_FILE) ||
        backwardsCompatibleEnv.HTML_FILE ||
        'lib/app/index.tpl.html'
      const YAML_CONFIG =
        (process.env && process.env.YAML_CONFIG) ||
        backwardsCompatibleEnv.YAML_CONFIG ||
        '../config.yml'
      // resolve the custom js file. If it is present, copy the file to a
      // temporary folder within this project so that the file will be able to
      // use the node_modules from this project
      let customJsFile = './config.js'
      const JS_CONFIG =
        (process.env && process.env.JS_CONFIG) ||
        backwardsCompatibleEnv.JS_CONFIG ||
        null
      if (JS_CONFIG) {
        const splitPath = JS_CONFIG.split(path.sep)
        customJsFile = `../tmp/${splitPath[splitPath.length - 1]}`
        // copy location is relative to root, while js file for app is relative to lib
        fs.copySync(JS_CONFIG, `./tmp/${splitPath[splitPath.length - 1]}`)
      }

      // Support React hot-reloading
      const hotLoaderEntries = []
      if (DEV_ENV) {
        hotLoaderEntries.push(
          require.resolve('react-dev-utils/webpackHotDevClient')
        )
      }
      webpackConfig.entry = [...hotLoaderEntries, paths.appIndexJs]

      // Allow for manual configuration of optimization plugins
      webpackConfig.optimization = {
        minimizer: [new TerserPlugin(), new OptimizeCSSAssetsPlugin({})]
      }

      // based on existing cycles. +1 for lib/app/actions/api-v2-ojp.js: it sits
      // inside the vendor apiV2 -> api -> apiV1 -> ui -> apiV2 cycle, which the
      // plugin then reports once more (starting from our module).
      const MAX_IMPORT_CYCLES = 8
      let detectedCycles = []

      // Custom plugins to allow trimet-mod-otp integration
      const hotLoaderPlugins = []
      if (env === 'development') {
        hotLoaderPlugins.push(new ReactRefreshWebpackPlugin())
      }

      webpackConfig.plugins = [
        ...hotLoaderPlugins,
        new HtmlWebpackPlugin({
          filename: 'index.html',
          inject: 'body',
          template: HTML_FILE,
          // TODO: make configurable which branding
          favicon: 'branding/opendatahub/favicon.ico'
        }),
        new MiniCssExtractPlugin(),
        // Swap vendor components for local overrides (route viewer link removed)
        new webpack.NormalModuleReplacementPlugin(
          /(^|\/)(app-menu|view-switcher)$/,
          (resource) => {
            const name = resource.request.split('/').pop()
            resource.request = path.resolve(
              __dirname,
              `lib/app/components/app/${name}`
            )
          }
        ),
        // Extend the upstream itinerary ordering without editing the submodule.
        new webpack.NormalModuleReplacementPlugin(
          /^\.\.\/(\.\.\/util\/state|util\/sortOptions)$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux') ||
                !resource.context.endsWith(path.join('components', 'narrative'))) return
            resource.request = path.resolve(__dirname, 'lib/app/util/itinerary-sort')
          }
        ),
        new webpack.NormalModuleReplacementPlugin(
          /^\.\/narrative-itineraries-header$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux') ||
                !resource.context.endsWith(path.join('components', 'narrative'))) return
            resource.request = path.resolve(__dirname, 'lib/app/components/app/trip-results-header')
          }
        ),
        // Use the local mobile header so the entire back button is actionable.
        new webpack.NormalModuleReplacementPlugin(
          /(^|\/)navigation-bar$/,
          (resource) => {
            if (!resource.context.endsWith(path.join('components', 'mobile')) ||
                !resource.context.includes('otp-react-redux')) return
            resource.request = path.resolve(
              __dirname,
              'lib/app/components/mobile/navigation-bar'
            )
          }
        ),
        // The vendor mobile screens import the upstream default-map directly
        // instead of using the one from the app context, so mobile would show
        // the upstream layers and controls. Point them at the app's own map.
        new webpack.NormalModuleReplacementPlugin(
          /(^|\/)(map\/)?default-map$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux')) return
            resource.request = path.resolve(
              __dirname,
              'lib/app/components/map/default-map'
            )
          }
        ),
        // The vendor MobileMain imports its welcome screen directly instead
        // of taking it from the app context, so a plain import can't swap it.
        // Point it at our copy, which has the Figma bottom panel chevron.
        new webpack.NormalModuleReplacementPlugin(
          /(^|\/)welcome-screen$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux')) return
            resource.request = path.resolve(
              __dirname,
              'lib/app/components/mobile/welcome-screen'
            )
          }
        ),
        // Same for its location search screen ("Imposta destinazione"): our
        // copy gives the field the trip form's icons instead of the red pin.
        new webpack.NormalModuleReplacementPlugin(
          /^\.\/location-search$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux') ||
                !resource.context.endsWith(path.join('components', 'mobile'))) return
            resource.request = path.resolve(
              __dirname,
              'lib/app/components/mobile/location-search'
            )
          }
        ),
        // The vendor MobileMain imports its own NearbyView directly, so mobile
        // showed the vendor stop cards (FontAwesome calendar, otp-ui red pin)
        // while desktop uses ours. Point it at the app's NoiNearbyView, which
        // takes the same `mobile` prop.
        new webpack.NormalModuleReplacementPlugin(
          /^\.\.\/viewers\/nearby\/nearby-view$/,
          (resource) => {
            if (!resource.context.includes('otp-react-redux') ||
                !resource.context.endsWith(path.join('components', 'mobile'))) return
            resource.request = path.resolve(
              __dirname,
              'lib/app/components/viewers/nearby/noi-nearby-view'
            )
          }
        ),
        // Route the vendor imports of actions/apiV2 to our module, which moves
        // single calls from OTP GraphQL to OJP. Only the relative requests made
        // inside the vendor code match: our module imports the original through
        // the @otp-react-redux alias.
        new webpack.NormalModuleReplacementPlugin(
          /^(\.\/|\.\.\/\.\.\/actions\/)apiV2$/,
          (resource) => {
            resource.request = path.resolve(
              __dirname,
              'lib/app/actions/api-v2-ojp'
            )
          }
        ),
        new webpack.DefinePlugin({
          CSS: JSON.stringify(CUSTOM_CSS),
          JS_CONFIG: JSON.stringify(customJsFile),
          // Optionally override the default config files with some other
          // files.
          YAML_CONFIG: JSON.stringify(YAML_CONFIG)
        }),
        new CircularDependencyPlugin({
          allowAsyncCycles: false,
          cwd: './lib',
          exclude: /node_modules/,
          failOnError: true,
          include: /lib\/app|otp-react-redux\/lib/,
          onDetected({ paths }) {
            detectedCycles.push(paths.join(' -> '))
          },
          onEnd({ compilation }) {
            if (detectedCycles.length > MAX_IMPORT_CYCLES) {
              compilation.errors.push(
                new Error(
                  `Too many circular dependencies. Detected: ${
                    detectedCycles.length
                  }, Allowed: ${MAX_IMPORT_CYCLES} (see config):\n${detectedCycles.join(
                    '\n'
                  )}`
                )
              )
            } else if (detectedCycles.length > 0) {
              console.warn(
                `${detectedCycles.length} circular dependencies were found:`
              )
              console.warn(detectedCycles.join('\n'))
            }
          },
          onStart() {
            detectedCycles = []
          }
        })
      ].concat(DEV_ENV ? [] : [new webpack.optimize.AggressiveMergingPlugin()])

      // Enable hot-reloading
      webpackConfig.devServer = {
        hot: true,
        static: './dist'
      }

      // Make source-maps useful
      webpackConfig.devtool = DEV_ENV ? 'eval-cheap-module-source-map' : 'none'

      // Match mastarm behavior
      webpackConfig.output = {
        filename: 'bundle.js',
        path: path.join(__dirname, '/dist'),
        publicPath: ''
      }
      webpackConfig.stats = "verbose";

      return webpackConfig
    }
  }
}
