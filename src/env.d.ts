/// <reference types="svelte" />

declare module '*.css?inline' {
  const css: string;
  export default css;
}

declare module '*.woff2?inline' {
  const src: string;
  export default src;
}
