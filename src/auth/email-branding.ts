// Mail clients strip <script>/relative assets, so the logo must be an
// absolute URL pointing at the production frontend — it's hardcoded rather
// than derived from FRONTEND_URL so local/dev sends still render a real
// image instead of a broken link to localhost.
export const EMAIL_LOGO_URL = 'https://ilhamfirmanashari.my.id/images/logo.png';

export const EMAIL_LOGO_HTML = `<img src="${EMAIL_LOGO_URL}" alt="IFA" height="32" style="display:block;height:32px;width:auto;margin-bottom:20px" />`;
