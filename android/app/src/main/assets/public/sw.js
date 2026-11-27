/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "2ba7486830ce3924208ee14183f48286"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ea73c7a882778e6637647d72dba75dab"
  }, {
    "url": "pwa-192x192.png",
    "revision": "687d2ac20ed1f9a1547e9f997c8936b0"
  }, {
    "url": "index.html",
    "revision": "8f1002e4da456ec1e3bfa918b852f7f4"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a211704a631551782d4f95cb60f6bdce"
  }, {
    "url": "src/assets/images/moja_splash_screen_1795440204574.jpg",
    "revision": "13e939a275b82c8638bb1fe25ed1aa06"
  }, {
    "url": "src/assets/images/moja_app_icon_1795440204753.jpg",
    "revision": "41c1767cd892e7d10b79873f4124e8c6"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-hX5jF2cP.js",
    "revision": null
  }, {
    "url": "assets/index-BoRFPVoc.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a211704a631551782d4f95cb60f6bdce"
  }, {
    "url": "pwa-192x192.png",
    "revision": "687d2ac20ed1f9a1547e9f997c8936b0"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ea73c7a882778e6637647d72dba75dab"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "2ba7486830ce3924208ee14183f48286"
  }, {
    "url": "manifest.webmanifest",
    "revision": "60086dcee2d8548f32ed4c5e75c73711"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/g\//, /^\/s\//]
  }));

}));
