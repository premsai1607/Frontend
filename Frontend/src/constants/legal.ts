export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalDocument {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Privacy policy',
  updated: 'December 10, 2026',
  intro:
    'Yaad ("we", "us") respects your privacy. This policy explains what information we collect, how we use it, and the choices you have.',
  sections: [
    {
      heading: '1. Information we collect',
      body:
        'Account details you provide: your name, @username, email address, password (stored only as a one-way hash) and optional profile photo.\n\nContent you create: reminders, due times, categories, amounts and notes.\n\nConnections: the friends you add, the reminders you send to or receive from them, people you block, and reports you file.\n\nTechnical data: the time you last signed in, and your IP address in short-lived security logs used to stop abuse.',
    },
    {
      heading: '2. How we use your information',
      body:
        'To create and secure your account, deliver reminders and notifications, let friends find you by @username, keep the community safe by reviewing reports, and improve the app. We never sell your personal information and we do not show ads.',
    },
    {
      heading: '3. What others can see',
      body:
        'Other users can see your name, @username and profile photo when they search for you. Only accepted friends can send you reminders. The reminders you send are visible to you and the recipient.',
    },
    {
      heading: '4. Photos and permissions',
      body:
        'We ask for access to your photo library or camera only when you choose to set a profile photo. You can remove your photo at any time from your profile.',
    },
    {
      heading: '5. Data storage and security',
      body:
        'Data travels between the app and our servers over encrypted HTTPS connections. Your sign-in token is kept in your device’s secure keystore. Passwords are stored as one-way hashes that we cannot read. Support staff can see account details and activity counts, but not the text of your personal reminders. No method of storage or transmission is 100% secure, but we work hard to protect your information.',
    },
    {
      heading: '6. Your choices',
      body:
        'You can edit your profile, change your password, remove or block people, report abuse, delete reminders and sign out on all devices at any time.\n\nDelete your account: open Profile → Delete account in the app. This permanently deletes your profile, photo, reminders, friends, friend requests and shared reminders from our servers straight away. Reports you filed about others are kept without your name so our team can finish reviewing them. If you cannot sign in, email privacy@yaad.app from your account’s email address and we will delete it for you.',
    },
    {
      heading: '7. Children',
      body:
        'Yaad is not intended for children under 13, and we do not knowingly collect their personal information.',
    },
    {
      heading: '8. Changes to this policy',
      body:
        'We may update this policy from time to time. We will notify you in the app when we make significant changes.',
    },
    {
      heading: '9. Contact us',
      body: 'Questions about privacy? Email us at privacy@yaad.app.',
    },
  ],
};

export const TERMS_AND_CONDITIONS: LegalDocument = {
  title: 'Terms & conditions',
  updated: 'December 10, 2026',
  intro:
    'By creating an account or using Yaad, you agree to these terms. Please read them carefully.',
  sections: [
    {
      heading: '1. Your account',
      body:
        'You must provide accurate information and keep your password secure. You are responsible for all activity under your account. Each @username is unique and may be reclaimed if it impersonates someone or violates these terms.',
    },
    {
      heading: '2. Acceptable use',
      body:
        'Do not use the app to harass, spam or threaten others, send unlawful content, or attempt to access accounts or data that are not yours. Friend requests and reminders should only be sent to people who want them.',
    },
    {
      heading: '3. Reminders and notifications',
      body:
        'We do our best to deliver reminders on time, but delivery depends on your device, settings and network. Do not rely on the app as the only reminder for critical tasks such as medication or payments.',
    },
    {
      heading: '4. Payments and third-party apps',
      body:
        'Links such as UPI payments or WhatsApp open third-party apps. We are not responsible for transactions or content in those services; their own terms apply.',
    },
    {
      heading: '5. Your content',
      body:
        'You own the content you create. You give us permission to store and process it only as needed to run the app and deliver reminders to the people you choose.',
    },
    {
      heading: '6. Safety, termination and deletion',
      body:
        'You can block or report anyone from the Friends tab. Our team reviews reports and may suspend accounts that violate these terms. You may stop using the app and delete your account at any time from Profile → Delete account.',
    },
    {
      heading: '7. Disclaimer and liability',
      body:
        'The app is provided "as is" without warranties of any kind. To the extent permitted by law, we are not liable for missed reminders or indirect losses arising from use of the app.',
    },
    {
      heading: '8. Changes to these terms',
      body:
        'We may update these terms. Continuing to use the app after changes take effect means you accept the updated terms.',
    },
    {
      heading: '9. Contact',
      body: 'Questions about these terms? Email us at support@yaad.app.',
    },
  ],
};
