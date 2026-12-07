import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { IGym } from '../models/Gym';
import { IMember } from '../models/Member';
import { IMembership } from '../models/Membership';
import { IPayment } from '../models/Payment';
import { calculateAge, calculateBMI, dayjs, formatCurrency } from '../utils/calculations';

function collectPdfBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

export async function generatePaymentReceiptPdf(params: {
  gym: IGym;
  payment: IPayment;
  member: IMember;
  membership?: IMembership | null;
  recordedByName: string;
}): Promise<Buffer> {
  const { gym, payment, member, membership, recordedByName } = params;
  const doc = new PDFDocument({ size: 'A4', margin: 48 });

  // Header bar
  doc.rect(0, 0, doc.page.width, 96).fill('#0F172A');
  doc
    .fillColor('#FFFFFF')
    .fontSize(20)
    .font('Helvetica-Bold')
    .text(gym.name, 48, 28);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#CBD5E1')
    .text(
      [gym.address, gym.city, gym.phone, gym.email].filter(Boolean).join(' • '),
      48,
      54
    );

  doc
    .fillColor('#FFFFFF')
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('PAYMENT RECEIPT', 0, 34, { align: 'right', width: doc.page.width - 48 });
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#94A3B8')
    .text(`#${gym.receiptSettings.prefix}-${payment.paymentId}`, 0, 52, {
      align: 'right',
      width: doc.page.width - 48,
    });

  doc.moveDown(4);
  doc.fillColor('#0F172A');

  const topY = 124;
  // Left: Member Info
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#64748B').text('BILLED TO', 48, topY);
  doc.fontSize(12).font('Helvetica-Bold').fillColor('#0F172A').text(member.fullName, 48, topY + 16);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#334155')
    .text(`Member ID: ${member.memberId}`, 48, topY + 34)
    .text(`Mobile: ${member.mobile}`, 48, topY + 49);
  if (member.email) {
    doc.text(`Email: ${member.email}`, 48, topY + 64);
  }

  // Right: Receipt Metadata
  const rightX = 330;
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#64748B').text('RECEIPT DETAILS', rightX, topY);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#334155')
    .text(`Payment ID: ${payment.paymentId}`, rightX, topY + 16)
    .text(
      `Date: ${dayjs(payment.paymentDate).tz(gym.timezone).format('DD MMM YYYY, hh:mm A')}`,
      rightX,
      topY + 31
    )
    .text(`Method: ${payment.paymentMethod.toUpperCase()}`, rightX, topY + 46)
    .text(`Status: ${payment.status.toUpperCase()}`, rightX, topY + 61);
  if (payment.transactionReference) {
    doc.text(`Ref: ${payment.transactionReference}`, rightX, topY + 76);
  }

  // Table Box
  const tableY = 236;
  doc.rect(48, tableY, doc.page.width - 96, 28).fill('#F1F5F9');
  doc
    .fillColor('#0F172A')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('DESCRIPTION', 60, tableY + 9)
    .text('TYPE', 320, tableY + 9)
    .text('AMOUNT', 440, tableY + 9, { width: 95, align: 'right' });

  const rowY = tableY + 40;
  const planName = membership?.planSnapshot?.name || 'Gym Payment / Advance';
  doc
    .font('Helvetica')
    .fillColor('#1E293B')
    .fontSize(10)
    .text(planName, 60, rowY, { width: 240 })
    .text(payment.type.toUpperCase(), 320, rowY)
    .font('Helvetica-Bold')
    .text(formatCurrency(payment.amount, gym.currency, gym.currencySymbol), 440, rowY, {
      width: 95,
      align: 'right',
    });

  if (membership) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#64748B')
      .text(
        `Validity: ${dayjs(membership.startDate).tz(gym.timezone).format('DD MMM YYYY')} - ${dayjs(membership.endDate).tz(gym.timezone).format('DD MMM YYYY')}`,
        60,
        rowY + 18
      );
  }

  doc
    .moveTo(48, rowY + 46)
    .lineTo(doc.page.width - 48, rowY + 46)
    .strokeColor('#E2E8F0')
    .stroke();

  // Summary totals
  const summaryY = rowY + 64;
  if (membership) {
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#475569')
      .text('Plan Final Price:', 320, summaryY)
      .text(
        formatCurrency(membership.finalPrice, gym.currency, gym.currencySymbol),
        440,
        summaryY,
        { width: 95, align: 'right' }
      )
      .text('Total Paid to Date:', 320, summaryY + 18)
      .text(
        formatCurrency(membership.amountPaid, gym.currency, gym.currencySymbol),
        440,
        summaryY + 18,
        { width: 95, align: 'right' }
      )
      .font('Helvetica-Bold')
      .fillColor(membership.outstandingBalance > 0 ? '#DC2626' : '#059669')
      .text('Outstanding Balance:', 320, summaryY + 36)
      .text(
        formatCurrency(membership.outstandingBalance, gym.currency, gym.currencySymbol),
        440,
        summaryY + 36,
        { width: 95, align: 'right' }
      );
  }

  // Footer
  const footerY = 710;
  if (gym.receiptSettings.gstNumber) {
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#475569')
      .text(`GSTIN: ${gym.receiptSettings.gstNumber}`, 48, footerY - 36);
  }
  doc
    .fontSize(9)
    .font('Helvetica')
    .fillColor('#64748B')
    .text(`Recorded by: ${recordedByName}`, 48, footerY - 18)
    .text(gym.receiptSettings.footerNote, 48, footerY, {
      width: doc.page.width - 96,
      align: 'center',
    });

  return collectPdfBuffer(doc);
}

export async function generateMemberProfilePdf(params: {
  gym: IGym;
  member: IMember;
  membership?: IMembership | null;
}): Promise<Buffer> {
  const { gym, member, membership } = params;
  const doc = new PDFDocument({ size: 'A4', margin: 48 });

  const qrBuffer = await QRCode.toBuffer(
    JSON.stringify({ gymId: gym._id.toString(), memberId: member.memberId, token: member.qrToken }),
    { width: 140, margin: 1 }
  );

  doc.rect(0, 0, doc.page.width, 84).fill('#0F172A');
  doc
    .fillColor('#FFFFFF')
    .fontSize(18)
    .font('Helvetica-Bold')
    .text(`${gym.name} — Member Profile & ID Card`, 48, 30);

  doc.image(qrBuffer, doc.page.width - 172, 108, { width: 120 });

  let y = 112;
  const age = calculateAge(member.dateOfBirth, gym.timezone);
  const bmi = calculateBMI(member.heightCm, member.weightKg);

  const lines: Array<[string, string]> = [
    ['Member ID', member.memberId],
    ['Full Name', member.fullName],
    ['Status', member.membershipStatus.toUpperCase()],
    ['Mobile', member.mobile],
    ['Email', member.email || '—'],
    ['Gender / Age', `${member.gender} / ${age !== null ? `${age} yrs` : '—'}`],
    ['Address', [member.address, member.city].filter(Boolean).join(', ') || '—'],
    [
      'Emergency Contact',
      member.emergencyContact?.name
        ? `${member.emergencyContact.name} (${member.emergencyContact.relationship || 'Contact'}) - ${member.emergencyContact.phone || ''}`
        : '—',
    ],
    [
      'Body Metrics',
      `Height: ${member.heightCm || '—'} cm | Weight: ${member.weightKg || '—'} kg | BMI: ${bmi ?? '—'}`,
    ],
    [
      'Active Plan',
      membership
        ? `${membership.planSnapshot.name} (${dayjs(membership.startDate).format('DD MMM YY')} - ${dayjs(membership.endDate).format('DD MMM YY')})`
        : 'No assigned plan',
    ],
  ];

  for (const [label, value] of lines) {
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#64748B').text(label.toUpperCase(), 48, y);
    doc.fontSize(11).font('Helvetica').fillColor('#0F172A').text(value, 48, y + 13, { width: 340 });
    y += 38;
  }

  return collectPdfBuffer(doc);
}

export async function generateTableReportPdf(params: {
  gym: IGym;
  title: string;
  subtitle: string;
  columns: Array<{ header: string; key: string; width: number }>;
  rows: Array<Record<string, string | number>>;
}): Promise<Buffer> {
  const { gym, title, subtitle, columns, rows } = params;
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });

  doc.rect(0, 0, doc.page.width, 64).fill('#0F172A');
  doc.fillColor('#FFFFFF').fontSize(16).font('Helvetica-Bold').text(`${gym.name} — ${title}`, 36, 18);
  doc.fillColor('#CBD5E1').fontSize(9).font('Helvetica').text(subtitle, 36, 40);

  let y = 84;
  const drawHeader = () => {
    doc.rect(36, y, doc.page.width - 72, 22).fill('#F1F5F9');
    let x = 42;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A');
    for (const col of columns) {
      doc.text(col.header.toUpperCase(), x, y + 7, { width: col.width - 6, ellipsis: true });
      x += col.width;
    }
    y += 26;
  };

  drawHeader();

  for (const row of rows.slice(0, 300)) {
    if (y > doc.page.height - 50) {
      doc.addPage({ size: 'A4', layout: 'landscape', margin: 36 });
      y = 36;
      drawHeader();
    }
    let x = 42;
    doc.fontSize(8.5).font('Helvetica').fillColor('#1E293B');
    for (const col of columns) {
      const val = row[col.key] !== undefined && row[col.key] !== null ? String(row[col.key]) : '—';
      doc.text(val, x, y, { width: col.width - 6, ellipsis: true });
      x += col.width;
    }
    y += 18;
  }

  return collectPdfBuffer(doc);
}
