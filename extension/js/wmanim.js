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
  }
];
