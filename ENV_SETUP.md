# Vercel Environment Variables Setup

This document lists the required environment variables for deploying DinePlus to Vercel.

## Required Environment Variables

Add these in your Vercel project settings under **Settings > Environment Variables**:

### Application URL
- `NEXT_PUBLIC_APP_URL` - Your production URL (e.g., `https://dinepluss.vercel.app` or `https://your-domain.com`)

### Database
- `MONGODB_URI` - Your MongoDB connection string (e.g., `mongodb+srv://user:password@cluster.mongodb.net/dineplus?retryWrites=true&w=majority`)

### Authentication
- `AUTH_SECRET` - A random secret string for session encryption (generate with: `openssl rand -base64 32`)
- `TABLE_SESSION_SECRET` - Another random secret for table sessions (generate with: `openssl rand -base64 32`)

### Environment
- `NODE_ENV` - Set to `production` for production deployments

### Super Admin (Optional)
- `SUPER_ADMIN_EMAIL` - Email for the platform super admin account
- `SUPER_ADMIN_PASSWORD` - Password for the super admin account (must be at least 6 characters)

## Restaurant Subscription Billing

- `DINEPLUS_UPI_ID` - DinePlus platform UPI ID shown to restaurants for SaaS subscription fees (not restaurant/customer bill payments)
- `DINEPLUS_UPI_QR_URL` - Public URL for DinePlus's subscription-payment QR image
- `CRON_SECRET` - Bearer token used by the daily `/api/cron/subscriptions` job
- Configure `SMTP_*` or `RESEND_API_KEY` and `EMAIL_FROM`/`SMTP_FROM` to deliver renewal reminder emails; without email or message-provider configuration, reminders are not recorded as sent.
- Optional `SUBSCRIPTION_SMS_WEBHOOK_URL` and/or `SUBSCRIPTION_WHATSAPP_WEBHOOK_URL` - HTTPS endpoints accepting `{ "to": "phone", "text": "message" }` JSON; optional shared bearer token is `SUBSCRIPTION_MESSAGE_WEBHOOK_TOKEN`.

Razorpay subscription checkout and signed webhooks are disabled unless all of the following are configured: `RAZORPAY_SUBSCRIPTIONS_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Set the webhook URL to `/api/webhooks/razorpay/subscriptions`. Manual UPI claims are always verified by a Super Admin; they are never auto-marked paid.

## MongoDB IP Whitelist

If using MongoDB Atlas, you must whitelist Vercel's IP addresses. Since Vercel uses dynamic IPs, you have two options:

1. **Allow access from anywhere** (not recommended for production):
   - In MongoDB Atlas > Network Access > IP Access List
   - Add IP: `0.0.0.0/0`

2. **Use Vercel's IP ranges** (recommended):
   - Add Vercel's IP ranges from: https://vercel.com/docs/security/allow-listing
   - Current ranges may include: `8.8.8.8/8`, `10.0.0.0/8`, etc.

## Deployment Steps

1. Commit and push these changes to your repository
2. In Vercel dashboard, go to your project settings
3. Add all required environment variables
4. Redeploy your application
5. Test login with your credentials

## Troubleshooting

### Login fails with "Invalid environment configuration: NEXT_PUBLIC_APP_URL: Invalid URL"
- Add `NEXT_PUBLIC_APP_URL` to your Vercel environment variables
- Set it to your production URL: `https://dinepluss.vercel.app` (or your custom domain)
- Must be a valid URL with protocol (http:// or https://)

### Login fails with "Something went wrong"
- Check Vercel function logs for specific errors
- Verify `MONGODB_URI` is correct and database is accessible
- Ensure MongoDB IP whitelist includes Vercel's IPs
- Check that `AUTH_SECRET` and `TABLE_SESSION_SECRET` are set

### Database connection timeout
- Verify MongoDB connection string format
- Check MongoDB Atlas cluster status
- Ensure your MongoDB plan allows serverless connections

### Super admin not created
- Check that `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` are set
- Ensure password meets minimum 6 character requirement
- Check Vercel logs for seeding errors
