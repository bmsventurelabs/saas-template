//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"

export default [
  ...tanstackConfig,
  {
    ignores: [".output", ".nitro", ".vinxi", "dist", "build", "routeTree.gen.ts"],
  },
]
