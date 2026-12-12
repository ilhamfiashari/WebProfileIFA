/**
 * Perwalian sign-in and approval requests are open by default. Operators can
 * explicitly set PERWALIAN_OPEN=false to temporarily close the flow.
 * The approved UI explains that the chatbot service is still being prepared.
 */
export const PERWALIAN_OPEN = process.env.PERWALIAN_OPEN !== "false";
