/* Carlly - Pris | animations de texte pour WM : l'expression pour After Effects + la même chose en JS pour l'aperçu */
window.CP_WMANIM = [
  {
    id: 'pop', name: 'text animation 1',
    prop: 'scale', val: [0, 0, 0],
    expr: 'freq = 1;\ndecay = 5;\nduration = 0.40;\nretard = textIndex*thisComp.frameDuration*2;\nt = time - (inPoint + retard);\nstartVal = [100,100,100];endVal = [0,0,0];\nif (t < duration){\nlinear(t,0,duration,startVal,endVal);\n}else{\namp = (endVal - startVal)/duration;\nw = freq*Math.PI*2;\nendVal + amp*(Math.sin((t-duration)*w)/Math.exp(decay*(t-duration))/w);}',
    /* même calcul que l'expression : renvoie le « montant » (100 = effet à fond, 0 = lettre normale) */
    amount: function (time, textIndex, fd) {
      var freq = 1, decay = 5, duration = 0.40, t = time - textIndex * fd * 2;
      if (t < duration) return 100 + (0 - 100) * Math.max(0, Math.min(1, t / duration));
      var amp = (0 - 100) / duration, w = freq * Math.PI * 2;
      return 0 + amp * (Math.sin((t - duration) * w) / Math.exp(decay * (t - duration)) / w);
    }
  },
  {
    id: 'colorwave', name: 'text animation 2', free: true,
    prop: 'fill', val: [255 / 255, 79 / 255, 168 / 255],
    expr: '// PC:colorwave\n50 + 50 * Math.sin(time * 5 * 1.85 - textIndex * 0.8);',
    amount: function (time, textIndex) { return 50 + 50 * Math.sin(time * 5 * 1.85 - textIndex * 0.8); }
  },
  {
    id: 'bounce', name: 'text animation 3',
    prop: 'scale', val: [0, 0, 0],
    /* ton expression ; [s,s] devient [s,s,s] car le Montant du sélecteur a 3 valeurs */
    expr: 'delay = .060 ;\nmyDelay = delay*textIndex;\nt = (time - inPoint) - myDelay;\nif (t >= 0){\n  freq =2;\n  amplitude = 50;\n  decay = 8.0;\n  s = amplitude*Math.cos(freq*t*2*Math.PI)/Math.exp(decay*t);\n  [s,s,s]\n}else{\n  value\n}',
    amount: function (time, textIndex) {
      var t = time - 0.060 * textIndex;
      if (t < 0) return 100;
      return 50 * Math.cos(2 * t * 2 * Math.PI) / Math.exp(8 * t);
    }
  },
  {
    id: 'fadein', name: 'text animation 4', period: 3.2,
    prop: 'opacity', val: [0],
    expr: '// fondu lent à l\'entrée, lettre par lettre\nd = 1.2;\nstag = 0.04;\nt = time - inPoint - (textIndex - 1)*stag;\nv = ease(t, 0, d, 100, 0);\n[v,v,v]',
    amount: function (time, i) { var t = time - (i - 1) * 0.04; return 100 - 100 * sm(t / 1.2); }
  },
  {
    id: 'fadeout', name: 'text animation 5', period: 3.2, end: true,
    prop: 'opacity', val: [0],
    expr: '// fondu lent à la sortie, fini pile à la fin du calque\nd = 1.2;\nstag = 0.04;\nstart = outPoint - d - (textTotal - textIndex)*stag;\nv = ease(time, start, start + d, 0, 100);\n[v,v,v]',
    amount: function (time, i, fd, total, out) { var start = out - 1.2 - (total - i) * 0.04; return 100 * sm((time - start) / 1.2); }
  },
  {
    id: 'typewriter', name: 'text animation 6', period: 2.6,
    prop: 'opacity', val: [0],
    expr: '// machine à écrire : une lettre après l\'autre\ncps = 12;\nn = Math.floor((time - inPoint)*cps);\nv = (textIndex <= n) ? 0 : 100;\n[v,v,v]',
    amount: function (time, i) { return i <= Math.floor(time * 12) ? 0 : 100; }
  },
  {
    id: 'scalebounce', name: 'text animation 7', period: 2.6,
    prop: 'scale', val: [0, 0, 0],
    expr: '// scale bounce : chaque lettre grossit, dépasse et rebondit\ndelay = 0.05;\nt = time - inPoint - (textIndex - 1)*delay;\nif (t < 0){\n  [100,100,100]\n}else{\n  a = 100*Math.cos(2.5*t*2*Math.PI)/Math.exp(6*t);\n  [a,a,a]\n}',
    amount: function (time, i) { var t = time - (i - 1) * 0.05; return t < 0 ? 100 : 100 * Math.cos(2.5 * t * 2 * Math.PI) / Math.exp(6 * t); }
  },
  {
    id: 'posright', name: 'text animation 8', period: 2.6,
    prop: 'position', val: [400, 0, 0],
    expr: '// position bounce : les lettres arrivent de la droite et rebondissent\ndelay = 0.04;\nt = time - inPoint - (textIndex - 1)*delay;\nif (t < 0){\n  [100,100,100]\n}else{\n  a = 100*Math.cos(2*t*2*Math.PI)/Math.exp(7*t);\n  [a,a,a]\n}',
    amount: function (time, i) { var t = time - (i - 1) * 0.04; return t < 0 ? 100 : 100 * Math.cos(2 * t * 2 * Math.PI) / Math.exp(7 * t); }
  },
  {
    id: 'posleft', name: 'text animation 9', period: 2.6,
    prop: 'position', val: [-400, 0, 0],
    expr: '// position bounce : les lettres arrivent de la gauche et rebondissent\ndelay = 0.04;\nt = time - inPoint - (textIndex - 1)*delay;\nif (t < 0){\n  [100,100,100]\n}else{\n  a = 100*Math.cos(2*t*2*Math.PI)/Math.exp(7*t);\n  [a,a,a]\n}',
    amount: function (time, i) { var t = time - (i - 1) * 0.04; return t < 0 ? 100 : 100 * Math.cos(2 * t * 2 * Math.PI) / Math.exp(7 * t); }
  }
];
/* équivalent de ease() d'After Effects (lent au début et à la fin) */
function sm(x) { x = Math.max(0, Math.min(1, x)); return 0.5 - 0.5 * Math.cos(Math.PI * x); }
