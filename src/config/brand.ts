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
  rcNumber: '9562736', // CONFIRM WITH CLIENT: the client's pages disagree
  leader: { name: 'Rev. S.O. Adelugba', role: 'Founder & President' }, // CONFIRM WITH CLIENT: role/title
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
    { name: 'IAATI (International Accrediting Association of Theological Institutions, India)', status: 'accredited' },
    { name: 'Affiliated with Triumphant Christian University of America (TCUA), USA', status: 'affiliated' },
    { name: 'Partnered with La Plage Meta Verse, Abuja', status: 'partnered' },
    { name: 'National accreditation: ACHETS', status: 'in progress' },
    { name: 'GATA accreditation', status: 'in progress' },
  ],
  affiliationsInProgress: [
    'University of Winnipeg (in progress)',
    'Selinus University (in progress)',
    'Bethel Christian University (in progress)',
  ],
  gradingScale: { // CONFIRM WITH CLIENT
    type: '5.0',
    scale: { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 },
  },
}

export const officialNotice = `All degrees, certificates, and awards conferred by CCTSRC are theological and ministerial qualifications issued under the authority of the Ministry and recognized religious bodies. They are not conventional academic degrees intended for government employment, civil-service placement, or NYSC participation. Degrees awarded through the affiliate institution are strictly in Theology; all chaplaincy training is conducted within CCTSRC. Induction ceremonies, ministerial licences, and additional certifications are awarded through partnering association and chaplaincy institutions, in addition to CCTSRC's own awards.`

export function waLink(number = brand.whatsappNumbers[0], text = brand.whatsappPrefill) {
  const digits = number.replace(/[^0-9]/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}
