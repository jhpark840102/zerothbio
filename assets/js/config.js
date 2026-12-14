/*
 * ZerothBIO website — contact form settings (EN + KR pages share this file)
 * Fill in the three EmailJS values after setup (see form-backend/README.md).
 * If they are empty, the form falls back to opening the visitor's email app.
 */
window.ZBIO_FORM = {
  provider: 'emailjs',            // 'emailjs' | 'endpoint' | 'mailto'

  emailjs: {
    publicKey:  '',               // Account → General → Public Key
    serviceId:  '',               // Email Services → Service ID (e.g. service_xxxxxxx)
    templateId: ''                // Email Templates → admin notification Template ID (e.g. template_xxxxxxx)
  },

  endpoint: '',                   // alternative backend URL (Apps Script / Formspree) when provider = 'endpoint'
  adminEmail: 'zerothbio@zerothbio.com', // client email-app fallback; EmailJS recipients are set in its server template
  minFillMs: 3000,                // faster submissions are held with a retry notice; entries are preserved
  throttleMs: 10000               // one submission per 10 s per browser
};
