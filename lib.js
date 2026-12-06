(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.UnitLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  // every factor is "how many SI base units is one of this unit"
  var QUANTITIES = {
    length: { base: 'm', units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, 'µm': 1e-6, nm: 1e-9, inch: 0.0254, ft: 0.3048, mile: 1609.344, 'nautical mile': 1852 } },
    mass: { base: 'kg', units: { kg: 1, g: 1e-3, mg: 1e-6, tonne: 1000 } },
    time: { base: 's', units: { s: 1, ms: 1e-3, 'µs': 1e-6, min: 60, h: 3600, day: 86400 } },
    area: { base: 'm²', units: { 'm²': 1, 'cm²': 1e-4, 'mm²': 1e-6, 'km²': 1e6, hectare: 1e4 } },
    volume: { base: 'm³', units: { 'm³': 1, litre: 1e-3, mL: 1e-6, 'cm³': 1e-6 } },
    speed: { base: 'm/s', units: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, 'knot': 0.514444 } },
    force: { base: 'N', units: { N: 1, kN: 1000, mN: 1e-3, dyne: 1e-5, kgf: 9.80665 } },
    energy: { base: 'J', units: { J: 1, kJ: 1000, MJ: 1e6, cal: 4.184, kcal: 4184, eV: 1.602176634e-19, keV: 1.602176634e-16, MeV: 1.602176634e-13, kWh: 3.6e6 } },
    power: { base: 'W', units: { W: 1, kW: 1000, MW: 1e6, hp: 745.699872 } },
    pressure: { base: 'Pa', units: { Pa: 1, kPa: 1000, MPa: 1e6, bar: 1e5, atm: 101325, mmHg: 133.322387415, torr: 133.322368421 } },
    charge: { base: 'C', units: { C: 1, mC: 1e-3, 'µC': 1e-6, nC: 1e-9 } },
    current: { base: 'A', units: { A: 1, mA: 1e-3, 'µA': 1e-6 } },
    voltage: { base: 'V', units: { V: 1, mV: 1e-3, kV: 1000 } },
    resistance: { base: 'Ω', units: { 'Ω': 1, 'kΩ': 1000, 'MΩ': 1e6 } },
    frequency: { base: 'Hz', units: { Hz: 1, kHz: 1000, MHz: 1e6, GHz: 1e9 } }
  };

  var PREFIXES = [
    { name: 'yotta', symbol: 'Y', exp: 24 }, { name: 'zetta', symbol: 'Z', exp: 21 },
    { name: 'exa', symbol: 'E', exp: 18 }, { name: 'peta', symbol: 'P', exp: 15 },
    { name: 'tera', symbol: 'T', exp: 12 }, { name: 'giga', symbol: 'G', exp: 9 },
    { name: 'mega', symbol: 'M', exp: 6 }, { name: 'kilo', symbol: 'k', exp: 3 },
    { name: 'hecto', symbol: 'h', exp: 2 }, { name: 'deca', symbol: 'da', exp: 1 },
    { name: 'none', symbol: '', exp: 0 },
    { name: 'deci', symbol: 'd', exp: -1 }, { name: 'centi', symbol: 'c', exp: -2 },
    { name: 'milli', symbol: 'm', exp: -3 }, { name: 'micro', symbol: 'µ', exp: -6 },
    { name: 'nano', symbol: 'n', exp: -9 }, { name: 'pico', symbol: 'p', exp: -12 },
    { name: 'femto', symbol: 'f', exp: -15 }
  ];

  function quantityOf(unit) {
    for (var q in QUANTITIES) {
      if (Object.prototype.hasOwnProperty.call(QUANTITIES[q].units, unit)) return q;
    }
    return null;
  }
  function unitList(quantity) {
    var q = QUANTITIES[quantity];
    return q ? Object.keys(q.units) : [];
  }
  function convert(value, from, to) {
    if (!isFinite(value)) return { ok: false, reason: 'the value must be a number' };
    var qf = quantityOf(from), qt = quantityOf(to);
    if (!qf) return { ok: false, reason: 'unknown unit: ' + from };
    if (!qt) return { ok: false, reason: 'unknown unit: ' + to };
    if (qf !== qt) return { ok: false, reason: 'cannot convert ' + qf + ' (' + from + ') to ' + qt + ' (' + to + ')' };
    var f = QUANTITIES[qf].units;
    var out = value * f[from] / f[to];
    return { ok: true, value: out, quantity: qf, base: QUANTITIES[qf].base };
  }
  function prefixOf(symbol) {
    for (var i = 0; i < PREFIXES.length; i++) if (PREFIXES[i].symbol === symbol) return PREFIXES[i];
    return null;
  }
  // move a value from one SI prefix to another of the same base unit
  function convertPrefix(value, fromSymbol, toSymbol) {
    var a = prefixOf(fromSymbol), b = prefixOf(toSymbol);
    if (!a) return { ok: false, reason: 'unknown prefix: ' + fromSymbol };
    if (!b) return { ok: false, reason: 'unknown prefix: ' + toSymbol };
    return { ok: true, value: value * Math.pow(10, a.exp - b.exp), exponent: a.exp - b.exp };
  }
  // round to a given number of significant figures, keeping trailing zeros
  function sigFigs(x, n) {
    if (!isFinite(x)) return '—';
    n = n || 3;
    if (x === 0) return n <= 1 ? '0' : '0.' + new Array(n).join('0');
    var s = Number(x).toPrecision(n);
    if (s.indexOf('e') < 0) return s;
    var parts = s.split('e');
    var mant = parts[0], exp = parseInt(parts[1], 10);
    if (exp < -7 || exp >= 21) return mant + '×10^' + exp;
    var neg = mant.charAt(0) === '-';
    if (neg) mant = mant.slice(1);
    var digits = mant.replace('.', '');
    var out;
    if (exp >= 0) {
      var intLen = exp + 1;
      out = digits.length <= intLen ? digits + new Array(intLen - digits.length + 1).join('0')
        : digits.slice(0, intLen) + '.' + digits.slice(intLen);
    } else {
      out = '0.' + new Array(-exp).join('0') + digits;
    }
    return (neg ? '-' : '') + out;
  }
  function scientific(x, n) {
    if (!isFinite(x)) return '—';
    n = n || 3;
    if (x === 0) return '0';
    var exp = Math.floor(Math.log10(Math.abs(x)));
    var mant = x / Math.pow(10, exp);
    var m = Number(mant.toPrecision(n));
    if (Math.abs(m) >= 10) { m = m / 10; exp += 1; }
    return m.toFixed(Math.max(0, n - 1)) + '×10^' + exp;
  }
  function autoFormat(x, n) {
    if (!isFinite(x)) return '—';
    var a = Math.abs(x);
    if (x !== 0 && (a >= 1e5 || a < 1e-3)) return scientific(x, n || 4);
    return sigFigs(x, n || 4);
  }
  function allQuantities() { return Object.keys(QUANTITIES); }
  return {
    QUANTITIES: QUANTITIES, PREFIXES: PREFIXES,
    quantityOf: quantityOf, unitList: unitList, convert: convert,
    prefixOf: prefixOf, convertPrefix: convertPrefix,
    sigFigs: sigFigs, scientific: scientific, autoFormat: autoFormat,
    allQuantities: allQuantities
  };
});
