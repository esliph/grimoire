// The types shipped with `natural` import a raw .ts source that does not compile under
// verbatimModuleSyntax; tsconfig `paths` points `natural` here, and the bench uses a single function.
declare const natural: { PorterStemmerPt: { stem(word: string): string } };
export default natural;
