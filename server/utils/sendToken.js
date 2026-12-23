export const sendToken = (user, statusCode, message, res) => {
  const token = user.generateToken();
  const isHttpsFrontend = (process.env.FRONTEND_URL || "").startsWith("https://");
  res.status(statusCode).cookie("token", token,{
    expires: new Date(Date.now() + (Number(process.env.COOKIE_EXPIRES) || 7) * 24 * 60 * 60 * 1000), // days
    httpOnly: true,
    // Cross-site cookie in production (Vercel -> Render); plain cookie on localhost
    sameSite: isHttpsFrontend ? "none" : "lax",
    secure: isHttpsFrontend,
  } ).json({
    success: true,
    message,
    user,
    token,
  });
};
