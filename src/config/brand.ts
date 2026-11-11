export const brand = {
  name: 'Chosen College of Theological Studies, Research and Chaplaincy',
  shortName: 'CCTSRC',
  formerName: 'Chosen Christian Theological Seminary',
  tagline: '…Rightly Dividing the Word of Truth…',
  heroTitle: 'Where the spiritual meets the academic.',
  heroSub: 'Integrating faith, scholarship, and practical ministry to raise leaders who transform nations.',
  address: 'Ado-Ekiti, Ekiti State, Nigeria',
  email: 'admission.cctsrc@gmail.com',
  whatsappNumbers: ['+2347017325091', '+2349036297195'],
  whatsappPrefill: 'Hello CCTSRC, I would like to learn more about admissions and programmes.',
  rcNumber: '9562736', // Source: CCTSRC Prospectus 2025-2030 (RC.9562736 printed on every page)
  founded: '2024', // Source: Prospectus 1.6 History of CCTSRC
  leader: { name: 'Rev. S.O. Adelugba', role: 'President & Founder' }, // Source: Prospectus "Pioneers/Academic Directors" + 1.8 Administrative Leadership (President/Rector)
  socials: {
    facebook: '',
    x: '',
    instagram: '',
    youtube: '',
  },
  colors: {
    primary: '#0b2a4a',
    accent: '#d4a017',
    surface: '#fffdf7',
  },
  assets: {
    logo: '',
    hero: '',
    leader: '',
    campus: [],
    partners: [],
    og: '',
  },
  accreditation: [
    // Source: CCTSRC Prospectus 2025-2030, §1.9 Accreditation Status
    { name: 'IAATI (International Accrediting Association of Theological Institutions)', status: 'accredited' },
    { name: 'Triumphant Christian University of America (TCUA), USA', status: 'affiliated' },
    { name: 'La Plage Meta Verse, Abuja (professional certificate partner)', status: 'partnered' },
    { name: 'National Universities Commission (NUC) — registration', status: 'in progress' },
    { name: 'Association of Christian Theological Schools (ACTS) — recognition', status: 'in progress' },
    { name: 'Nigerian Chaplaincy Council — chaplaincy programme certification', status: 'in progress' },
  ],
  accreditationDisclosure: 'Degrees, diplomas, and certificates issued by CCTSRC are institutional credentials. Transferability to other universities, seminaries, or colleges is not guaranteed and is subject to the receiving institution\'s policies. CCTSRC is not currently accredited by any Nigerian Accreditors but accredited by international accrediting body. Students are informed of this before enrollment.',
  gradingScale: { // Source: Prospectus §3.12 Grading Scale & GPA Calculation (4.0 scale)
    type: '4.0',
    scale: { A: 4, B: 3, C: 2, D: 1, F: 0 },
  },
}

export const officialNotice = `All degrees, certificates, and awards conferred by CCTSRC are theological and ministerial qualifications issued under the authority of the Ministry and recognized religious bodies. They are not conventional academic degrees intended for government employment, civil-service placement, or NYSC participation. Degrees awarded through the affiliate institution are strictly in Theology; all chaplaincy training is conducted within CCTSRC. Induction ceremonies, ministerial licences, and additional certifications are awarded through partnering association and chaplaincy institutions, in addition to CCTSRC's own awards.`

export function waLink(number = brand.whatsappNumbers[0], text = brand.whatsappPrefill) {
  const digits = number.replace(/[^0-9]/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}
