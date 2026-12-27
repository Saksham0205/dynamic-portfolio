// All portfolio content lives here. Edit this file to change what the stations say.
export const links = {
  email: 'saksham252003@gmail.com',
  phone: '+918376063400',
  linkedin: 'https://linkedin.com/in/saksham-chauhan-252003',
  github: 'https://github.com/Saksham0205',
  resume: 'https://drive.google.com/uc?export=download&id=1Zgdvu51SOXNTGc5SwK2-0X4A4kwZUwR_',
};

const shots = (n, ids) => ids.map((i) => `shots/${n}-${i}.jpg`);

// The first board of every station is the big mural at the end of the hall.
export const stations = {
  home: {
    name: 'Saksham Central', hi: 'सक्षम सेंट्रल', topic: 'Introduction', landmark: 'indiaGate',
    boards: [
      { title: 'I build AI that talks back, and products people use.', meta: 'Saksham Chauhan, software engineer and founder',
        body: 'Ex-OmniDimension, ex-Spyne, founder of Ajnabee. Conversational AI, voice agents and full-stack products.' },
      { title: 'So far', stats: [['5+', 'products shipped'], ['10+', 'dashboards'], ['3.3M+', 'users targeted'], ['100+', 'devs mentored']] },
      { title: 'Founder of Ajnabee', body: 'I built a women-first salon booking ecosystem targeting 3.3M+ users across Delhi-NCR, leading a 10-member engineering and operations team.' },
      { title: 'Say hello', body: 'Building something with voice, AI or mobile? I’d love to hear about it. The Airport Express runs direct from here to Contact Terminal.', contact: true },
    ],
  },
  omni: {
    name: 'OmniDimension', hi: 'ओमनीडाइमेंशन', topic: 'Software Engineer, 2026', landmark: 'qutub',
    boards: [
      { title: 'Software Engineer at OmniDimension', meta: 'May 2026 to Sep 2026, remote, California, US', link: ['omnidim.io', 'https://omnidim.io'],
        tags: ['Python', 'LLM APIs', 'TTS/STT', 'Prompt Engineering', 'REST APIs', 'Analytics Pipelines', 'Voice Agents'] },
      { title: 'Conversational AI workflows', body: 'Built conversational AI workflows from requirements to production, integrating LLM APIs, prompt logic and REST API integrations.' },
      { title: 'Picking the right voice', body: 'Evaluated TTS and STT providers based on latency, transcription accuracy and voice quality for production voice agents.' },
      { title: 'Invoice management tool', body: 'Designed and built an internal invoice management tool end-to-end, including the data model, service layer and REST endpoints, automating billing workflows across customer accounts.' },
    ],
  },
  spyne: {
    name: 'Spyne', hi: 'स्पाइन', topic: 'SDE Intern, 2025', landmark: 'towers',
    boards: [
      { title: 'SDE Intern at Spyne', meta: 'May 2025 to Jan 2026, Gurgaon, India', link: ['spyne.ai', 'https://www.spyne.ai/'],
        tags: ['Next.js', 'Nest.js', 'MongoDB', 'REST APIs', 'CI/CD', 'AI Voice Workflows'] },
      { title: 'Conversational AI for car dealers', body: 'Virtual sales assistant handling after-hours inbound calls. It understands customer intent, answers inventory queries, and schedules appointments autonomously with a human-like voice. Engineered via Vapi and ElevenLabs.',
        steps: ['Inbound Call', 'Speech-to-Text', 'LLM Intent', 'Response Gen', 'Text-to-Speech', 'Action'] },
      { title: 'AI outbound campaign engine', body: 'Architected a multi-channel AI outbound campaign engine from scratch: automated voice-call workflows built with Sales and Ops, specced end-to-end and launched to production.' },
      { title: 'Call insights platform', body: 'Designed and deployed an AI-enabled call insights platform analyzing 100+ sales and service calls weekly with automated scoring.' },
      { title: 'Shipping pace', stats: [['5+', 'production-grade products in six months'], ['10+', 'internal dashboards on MongoDB pipelines']], body: 'The dashboards gave leadership real-time operational visibility, and the products accelerated cross-team delivery cycles.' },
    ],
  },
  ajnabee: {
    name: 'Ajnabee', hi: 'अजनबी', topic: 'Founder, 2024', landmark: 'lotus',
    boards: [
      { title: 'Founder & Lead Engineer, Ajnabee', meta: 'Jan 2024 to May 2025, New Delhi, India', link: ['See Ajnabee on Play Store', 'https://play.google.com/store/apps/details?id=com.ajnabee.ajnabee'],
        tags: ['Flutter', 'Firebase', 'Node.js', 'Firestore', 'GCP', 'REST APIs', 'Bloc'] },
      { title: 'The app', body: 'One-stop solution for hassle-free salon booking for women. Explore top salons, book appointments instantly, and manage bookings with real-time availability and ratings.',
        imgs: shots('ajnabee', [1, 2, 3]), tags: ['Flutter', 'Firebase', 'REST APIs', 'UPI Payments'], link: ['See Ajnabee on Play Store', 'https://play.google.com/store/apps/details?id=com.ajnabee.ajnabee'] },
      { title: 'The company', stats: [['10', 'member team'], ['3.3M+', 'target users in Delhi-NCR']], body: 'Founded and directed an engineering and operations team building a women-first salon booking ecosystem.' },
      { title: 'Built from the ground up', body: 'Built the entire Flutter app from the ground up: screen flows, Bloc state management, and backend API integration.' },
      { title: 'UPI payments', stats: [['30%', 'fewer payment failures']], body: 'Implemented robust UPI payment infrastructure.' },
    ],
  },
  partner: {
    name: 'Ajnabee Partner', hi: 'अजनबी पार्टनर', topic: 'Project', landmark: 'redFort',
    boards: [
      { title: 'Ajnabee Partner', meta: 'The salon-side app', body: 'Handles bookings, payment collection, staff scheduling, and daily workflow automation.', link: ['See Ajnabee Partner on Play Store', 'https://play.google.com/store/apps/details?id=com.ajnabeecorp.ajnabee_partner'] },
      { title: 'Inside the app', imgs: shots('partner', [1, 2, 3]), tags: ['Flutter', 'Firebase', 'Bloc', 'REST APIs'] },
      { title: 'Result', stats: [['40%', 'better operations efficiency']] },
    ],
  },
  reswipe: {
    name: 'Reswipe', hi: 'रीस्वाइप', topic: 'Project', landmark: 'tomb',
    boards: [
      { title: 'Reswipe', meta: 'Resume matching, with a swipe', body: 'ML-powered resume-matching and recommendation engine with a swipe-based UX. Recruiters and candidates are matched in real time.', link: ['See my GitHub', 'https://github.com/Saksham0205'] },
      { title: 'Inside the app', imgs: shots('reswipe', [1, 5, 6]), tags: ['Flutter', 'Firebase', 'Machine Learning', 'Recommendation Engine'] },
      { title: 'Result', stats: [['50%', 'engagement lift']] },
    ],
  },
  toolbox: {
    name: 'Toolbox Nagar', hi: 'टूलबॉक्स नगर', topic: 'Skills', landmark: 'towers',
    boards: [
      { title: 'What I work with', meta: 'Five toolkits', body: 'Languages, backend, mobile and web, AI and voice, cloud.' },
      { title: 'Languages', tags: ['Python', 'Dart', 'JavaScript', 'TypeScript', 'C/C++', 'SQL'] },
      { title: 'Backend & databases', tags: ['Node.js', 'Nest.js', 'REST APIs', 'Firebase & Firestore', 'MongoDB Pipelines', 'Redis', 'ClickHouse', 'Docker'] },
      { title: 'Frontend & mobile', tags: ['Flutter (Bloc / Provider)', 'Next.js', 'React', 'Tailwind CSS', 'Modern Web Architecture'] },
      { title: 'AI & voice engineering', tags: ['Conversational Voice Agents', 'LLM Workflows & Tool Calling', 'Prompt Engineering', 'Vapi & ElevenLabs', 'Evaluation & Analytics'] },
      { title: 'Cloud & DevSecOps', tags: ['Google Cloud Platform (GCP)', 'AWS', 'CI/CD Pipelines', 'Git & GitHub Actions'] },
    ],
  },
  awards: {
    name: 'Awards Chowk', hi: 'अवॉर्ड्स चौक', topic: 'Wins',
    boards: [
      { title: 'Big bets, landed.', meta: 'Three wins in 2023', body: 'For building Ajnabee, and for an AI built to survive.' },
      { title: 'IIIT Delhi 25 Under 25, winner', meta: '2023', body: 'Selected as one of Delhi’s top young innovators under 25, and won Best Startup Idea at age 20 for building Ajnabee, a scalable salon booking ecosystem for 3.3M+ users.' },
      { title: 'Survive-AI, Enspire’23, winner', meta: '2023', body: 'Secured 1st place at Survive AI (Young Entrepreneurs Society, University of Delhi). Built an AI system that outperformed 100+ competing teams.' },
      { title: 'Pitch Your Idea Summit, 3rd place', meta: '2023', body: 'Secured 3rd place pitching Ajnabee to a panel of 10+ active angel and venture investors at MAIT’s Pitch Your Idea Summit.' },
    ],
  },
  mentor: {
    name: 'Mentor Vihar', hi: 'मेंटर विहार', topic: 'Leadership',
    boards: [
      { title: 'Lifting others up', meta: 'Community and leadership', stats: [['100+', 'developers trained'], ['1000+', 'event participants']] },
      { title: 'Flutter Mentor, GDG MAIT', meta: 'Sept 2024 to Apr 2025', body: 'Trained 100+ developers across structured Flutter workshops and hands-on building sessions.' },
      { title: 'P.R. Head, TechCom, MAIT', meta: 'Oct 2023 to May 2026', body: 'Managed outreach and execution for HackWithMAIT and national ML/Blockchain events with 1000+ participants.' },
    ],
  },
  certs: {
    name: 'Certificate Bagh', hi: 'सर्टिफिकेट बाग़', topic: 'Certifications',
    boards: [
      { title: 'Always learning', meta: 'Eight certificates', body: 'Open any board to see the original.' },
      { title: 'Using AI as Your SEO Assistant', meta: 'LinkedIn, Sep 2024', link: ['View certificate', 'https://www.linkedin.com/learning/certificates/036c0f1d409f3cd48f5c8b6d1870024236d5c58739b64b7a5205c59f01572dec'] },
      { title: 'IIT Bombay Eureka Zonalist', meta: 'E-Cell, IIT Bombay, May 2024', link: ['View certificate', 'https://drive.google.com/file/d/1ZrnSs5wwx0y-m7MaPh0u9Hv3Owu5yZpi/view'] },
      { title: 'Survive AI First Position', meta: 'Shaheed Bhagat Singh College, DU, Nov 2023', link: ['View certificate', 'https://drive.google.com/file/d/19fRDRQxMv1w1QTCcxpMSHyRxaV9_DSWc/view'] },
      { title: 'Pitch Your Idea', meta: 'MAIT, Delhi, Oct 2023', link: ['View certificate', 'https://drive.google.com/file/d/1JcPTqJdakrr9uGTxfK7IFi05fo3R3ywd/view'] },
      { title: 'Flutter Development Bootcamp with Dart', meta: 'Udemy, Sep 2023', link: ['View certificate', 'https://drive.google.com/file/d/1jFs7ppm_BaJGSaucVTJlCmmjuL-rf7ia/view'] },
      { title: 'National Finalist, Venture Verse', meta: 'SSCBS Innovation (SIIF), Sep 2023', link: ['View certificate', 'https://drive.google.com/file/d/1BQFGEkd8TwDU9Eb_9A83cHDd89Shgf91/view'] },
      { title: 'Software Engineering Job Simulation', meta: 'Forage, NY Jobs CEO Council, Aug 2023', link: ['View certificate', 'https://forage-uploads-prod.s3.amazonaws.com/completion-certificates/New%20York%20Jobs%20CEO%20Council/7GYaMYxc6zEcbpjYL_New%20York%20Jobs%20CEO%20Council_FwPf2gJfAKBBviuhC_1693485333805_completion_certificate.pdf'] },
      { title: 'Mastercard Cybersecurity Virtual Experience', meta: 'Forage, Apr 2022', link: ['View certificate', 'https://forage-uploads-prod.s3.amazonaws.com/completion-certificates/mastercard/vcKAB5yYAgvemepGQ_Mastercard_FwPf2gJfAKBBviuhC_1649418681499_completion_certificate.pdf'] },
    ],
  },
  contact: {
    name: 'Contact Terminal', hi: 'कॉन्टैक्ट टर्मिनल', topic: 'Contact', landmark: 'airport',
    boards: [
      { title: 'Call me, maybe?', body: 'Building something with voice, AI or mobile? I’d love to hear about it.', contact: true },
      { title: 'Email', body: links.email, link: ['Write an email', `mailto:${links.email}`] },
      { title: 'Phone', body: '+91 83760 63400', link: ['Call', `tel:${links.phone}`] },
      { title: 'LinkedIn', body: 'saksham-chauhan-252003', link: ['Open LinkedIn', links.linkedin] },
      { title: 'GitHub', body: 'Saksham0205', link: ['Open GitHub', links.github] },
      { title: 'Resume', body: 'One file, everything on it.', link: ['Download resume', links.resume] },
    ],
  },
};

// The one-glance version of each station: what it was, when, and what I did there.
// `did` is [short headline, one plain sentence].
const brief = {
  home: { kind: 'Start here', role: 'Software engineer and founder', org: 'Saksham Chauhan', sum: 'I build AI that talks back, and products people use. Each station is one chapter of my work.',
    did: [['3 jobs', 'OmniDimension, Spyne and my own startup, Ajnabee.'], ['3 products', 'Ajnabee, Ajnabee Partner and Reswipe.'], ['Skills and wins', 'Toolbox, awards, mentoring and certificates.']] },
  omni: { kind: 'Job', role: 'Software Engineer', org: 'OmniDimension', when: 'May to Sep 2026', where: 'Remote, California, US', sum: 'I built AI that talks to people on the phone.',
    did: [['Voice AI, idea to production', 'Conversational workflows joining LLM APIs, prompt logic and REST integrations.'], ['Chose the voices', 'Tested TTS and STT providers on latency, accuracy and quality.'], ['Automated billing', 'An internal invoice tool, from data model to REST endpoints.']] },
  spyne: { kind: 'Internship', role: 'SDE Intern', org: 'Spyne', when: 'May 2025 to Jan 2026', where: 'Gurgaon, India', sum: 'I shipped 5+ production products in six months, mostly AI that makes and scores sales calls.',
    did: [['AI sales assistant', 'Answers after-hours calls for car dealers and books appointments.'], ['Outbound calling engine', 'Automated voice campaigns, built from scratch with Sales and Ops.'], ['Call insights', 'Scores 100+ sales and service calls every week.'], ['10+ dashboards', 'Real-time numbers for leadership, on MongoDB pipelines.']] },
  ajnabee: { kind: 'My startup', role: 'Founder & Lead Engineer', org: 'Ajnabee', when: 'Jan 2024 to May 2025', where: 'New Delhi, India', sum: 'I founded a salon booking app for women in Delhi-NCR and led a team of 10.',
    did: [['Built the whole app', 'Flutter screens, Bloc state management and backend APIs.'], ['Led 10 people', 'Engineering and operations, targeting 3.3M+ users.'], ['30% fewer failed payments', 'Through a sturdier UPI payment setup.']] },
  partner: { kind: 'Project', role: 'The app for salons', org: 'Ajnabee Partner', sum: 'The salon side of Ajnabee: everything a salon needs to run its day.',
    did: [['Bookings and payments', 'Appointments and payment collection in one place.'], ['Staff schedules', 'Daily workflow automation for the team.'], ['40% better efficiency', 'Measured on salon operations.']] },
  reswipe: { kind: 'Project', role: 'Resume matching, with a swipe', org: 'Reswipe', sum: 'Recruiters and candidates swipe, and machine learning finds the match in real time.',
    did: [['ML matching engine', 'Recommends resumes to recruiters, and jobs to candidates.'], ['Swipe interface', 'Built in Flutter and Firebase.'], ['50% more engagement', 'After moving to swipe-based matching.']] },
  toolbox: { kind: 'Skills', role: 'What I work with', org: 'Toolbox Nagar', sum: 'Five toolkits, from voice AI to mobile apps.',
    did: [['Languages', 'Python, Dart, JavaScript, TypeScript, C/C++, SQL.'], ['Backend', 'Node.js, Nest.js, MongoDB, Redis, ClickHouse, Docker.'], ['Mobile and web', 'Flutter, Next.js, React, Tailwind CSS.'], ['AI and voice', 'Voice agents, LLM tool calling, Vapi, ElevenLabs.'], ['Cloud', 'GCP, AWS, CI/CD, GitHub Actions.']] },
  awards: { kind: 'Awards', role: 'Three wins in 2023', org: 'Awards Chowk', sum: 'For building Ajnabee, and for an AI that beat 100+ teams.',
    did: [['25 Under 25, IIIT Delhi', 'Winner, plus Best Startup Idea at age 20.'], ['1st, Survive-AI', 'Enspire’23, University of Delhi.'], ['3rd, Pitch Your Idea', 'Pitched Ajnabee to 10+ investors at MAIT.']] },
  mentor: { kind: 'Leadership', role: 'Helping others build', org: 'Mentor Vihar', sum: 'I taught Flutter and ran outreach for national tech events.',
    did: [['Flutter Mentor, GDG MAIT', 'Trained 100+ developers. Sept 2024 to Apr 2025.'], ['P.R. Head, TechCom MAIT', 'Events with 1000+ participants. Oct 2023 to May 2026.']] },
  certs: { kind: 'Certificates', role: 'Always learning', org: 'Certificate Bagh', sum: 'Eight certificates, 2022 to 2024. Open the boards for the originals.',
    did: [['Startups', 'IIT Bombay Eureka Zonalist, Venture Verse finalist.'], ['Engineering', 'Flutter bootcamp, software engineering simulation.'], ['Security and AI', 'Mastercard cybersecurity, AI for SEO.']] },
  contact: { kind: 'Contact', role: 'Let’s talk', org: 'Contact Terminal', sum: 'Building something with voice, AI or mobile? I’d love to hear about it.',
    did: [['Email', links.email], ['Phone', '+91 83760 63400'], ['LinkedIn and GitHub', 'saksham-chauhan-252003, Saksham0205']] },
};
for (const k in brief) stations[k].brief = brief[k];
