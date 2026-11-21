// Builds the C++ test program around a candidate's solution. Shared by the Docker sandbox and the
// hosted site's serverless runner (api/run-cpp.mjs), so both grade C++ exactly the same way.
// No imports: this file must load anywhere.

const CPP_TYPE = /^(const\s+)?(int|long long|double|bool|char|string|vector<[\w<>\s]+>)\s*&?$/;

function checkSignature(signature) {
  if (!signature?.ret || !Array.isArray(signature.params)) throw new Error('This problem has no C++ signature');
  for (const type of [signature.ret, ...signature.params]) if (!CPP_TYPE.test(type)) throw new Error(`Unsupported C++ type: ${type}`);
}

/** The entry point that reads each test's arguments, calls the candidate's function and reports the result. */
function entryPoint(fn, signature) {
  checkSignature(signature);
  if (!/^[A-Za-z_]\w*$/.test(fn || '')) throw new Error('Invalid function name');
  const plain = (type) => type.replace(/^const\s+/, '').replace(/\s*&$/, '');
  const decls = signature.params.map((type, i) => `    ${plain(type)} a${i}; in.arg(a${i});`).join('\n');
  const args = signature.params.map((_, i) => `a${i}`).join(', ');
  return [
    'int main(int argc, char** argv) {',
    '  return sbx::run(argc, argv, [](sbx::Reader& in, sbx::Writer& out) {',
    decls,
    `    out.value(${fn}(${args}));`,
    '  });',
    '}',
    '',
  ].join('\n');
}

/** main.cpp for the Docker sandbox, which has harness.h and solution.cpp as separate files. */
export function cppMain(fn, signature) {
  return [
    '#include "harness.h"',
    '#define main candidate_main__ // a main() left in the solution must not clash with the harness',
    '#include "solution.cpp"',
    '#undef main',
    entryPoint(fn, signature),
  ].join('\n');
}

/** One self-contained source file, for compilers that take a single file and read tests from stdin. */
export function cppSingleFile(harness, code, fn, signature) {
  return [
    '#define SBX_STDIN 1',
    harness,
    '#define main candidate_main__',
    '#line 1 "solution.cpp"',
    code,
    '',
    '#undef main',
    entryPoint(fn, signature),
  ].join('\n');
}
