// Copyright 2026 Frederick Andrade Pérez. AGPL-3.0-only.
// Extracted from Grimorio app/qml/consulta.js f27a3dc.
// Modified 2026-11-27: CommonJS export only, OpenAI Codex under Arddhu direction.
// Reformatted 2026-12-26, no change in behavior: Claude (Anthropic) under Arddhu direction.
function trozos(texto) {
  var out = [];
  var actual = '';
  var comillas = false;
  for (var i = 0; i < texto.length; ++i) {
    var c = texto.charAt(i);
    if (c === '"') {
      comillas = !comillas;
    } else if (c === ' ' && !comillas) {
      if (actual.length > 0) {
        out.push(actual);
        actual = '';
      }
    } else {
      actual += c;
    }
  }
  if (actual.length > 0) out.push(actual);
  return out;
}

module.exports = { tokens: trozos };
