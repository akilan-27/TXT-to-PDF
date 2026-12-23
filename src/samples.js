const rows = [
  'Region,Quarter,Team,Orders,Revenue USD,Channel,Status,Notes',
  ...Array.from({ length: 10 }, (_, i) =>
    [
      ['South', 'East', 'West', 'North'][i % 4],
      'Q' + ((i % 4) + 1),
      'Team ' + (i + 1),
      80 + i * 9,
      3500 + i * 230,
      i % 2 ? 'Retail' : 'Online',
      'Closed',
      'Quarterly regional sales review',
    ].join(',')
  ),
];
export async function createSampleFile(source) {
  const f = source === 'doc' ? 'txt' : source;
  const text =
    '# Filefold | Sales review\n\nA local demonstration using fictional regional data.\n\n## Quarterly results\n\n' +
    rows.map((x) => '| ' + x.replaceAll(',', ' | ') + ' |').join('\n') +
    '\n\n## Follow-up\n\n- Compare retail and online orders.\n- Review teams with rising revenue.\n- Plan next quarter’s inventory.\n\n## Method\nEach row represents one team. Revenue is expressed in US dollars before returns.\n';
  let data = text,
    type = 'text/plain';
  if (['csv', 'tsv'].includes(f)) data = rows.join('\n').replaceAll(',', f === 'csv' ? ',' : '\t');
  if (['xlsx', 'xls', 'ods'].includes(f)) {
    const x = await import('@e965/xlsx'),
      book = x.utils.book_new();
    x.utils.book_append_sheet(book, x.utils.aoa_to_sheet(rows.map((r) => r.split(','))), 'Sales');
    x.utils.book_append_sheet(
      book,
      x.utils.aoa_to_sheet([
        ['Quarter', 'Target'],
        ['Q1', 4500],
      ]),
      'Targets'
    );
    data = x.write(book, { type: 'array', bookType: f });
    type = 'application/octet-stream';
  }
  if (f === 'docx') {
    data = (await import('./word')).wordFile(text);
    type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (f === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    for (const [i, section] of ['Quarterly sales', 'Regional outlook'].entries()) {
      if (i) doc.addPage();
      doc
        .setTextColor('#5636c4')
        .setFontSize(24)
        .text('Filefold / ' + section, 20, 30);
      doc
        .setTextColor('#222238')
        .setFontSize(12)
        .text('Sample report   |   Page ' + (i + 1) + ' of 2', 20, 44);
      rows
        .slice(1 + 5 * i, 6 + 5 * i)
        .forEach((r, n) => doc.text(r.split(',').slice(0, 6).join('   /   '), 20, 70 + n * 15));
    }
    data = doc.output('blob');
    type = data.type;
  }
  if (['jpg', 'png', 'webp'].includes(f)) {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 500;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181630';
    ctx.fillRect(0, 0, 800, 500);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ['#4c389b', '#7650f5', '#9985fb', '#d2caff', '#40cfb1'][i];
      ctx.fillRect(460 + i * 55, 365 - i * 53, 42, 135 + i * 53);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 68px sans-serif';
    ctx.fillText('Filefold', 60, 140);
    ctx.font = '28px sans-serif';
    ctx.fillText('Quarterly sales', 62, 194);
    type = 'image/' + (f === 'jpg' ? 'jpeg' : f);
    data = await new Promise((r) => c.toBlob(r, type, 0.93));
    c.width = 0;
    if (data?.type !== type) throw Error('Image encoding unavailable');
  }
  return new File([data], 'Filefold sample.' + f, { type });
}
