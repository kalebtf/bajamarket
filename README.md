# BajaMarket - Local Marketplace for Baja California

A mobile-first marketplace web application for buying and selling used items in Baja California, Mexico.

## 🚀 Features

### Phase 1 MVP (Implemented)

#### Authentication
- ✅ Email/password signup and login via Supabase Auth
- ✅ Google OAuth integration
- ✅ User profiles with name, photo, city, phone, and bio

#### Listings
- ✅ Create listings with title, description, price (MXN), category, condition, city, and up to 5 photos
- ✅ 8 categories: Electrónica, Ropa, Muebles, Vehículos, Hogar, Deportes, Juguetes, Otros
- ✅ 3 listing states: disponible, apartado, vendido
- ✅ 3 conditions: nuevo, usado, como nuevo
- ✅ Edit and delete own listings
- ✅ Image upload to Supabase Storage

#### Browse & Search
- ✅ Home feed with recent listings and infinite scroll ready
- ✅ Advanced filters: category, city, price range, condition
- ✅ Text search
- ✅ Sort by: newest, price low-high, price high-low

#### Contact & Social
- ✅ WhatsApp integration for contacting sellers
- ✅ In-app messaging system with real-time updates
- ✅ Like/save listings to favorites
- ✅ Share listing functionality
- ✅ View seller's other active listings

#### Internationalization
- ✅ Spanish (default) and English support
- ✅ next-intl integration with locale switching

#### UI/UX
- ✅ Mobile-first responsive design
- ✅ Bottom navigation: Inicio, Buscar, Publicar (+), Mensajes, Perfil
- ✅ Modern marketplace aesthetic with Tailwind CSS and shadcn/ui
- ✅ Clean, familiar UX similar to popular marketplaces

## 🛠 Tech Stack

- **Frontend**: Next.js 14 with App Router, TypeScript
- **UI**: Tailwind CSS + shadcn/ui components
- **Backend**: Supabase (Auth, Database, Storage, Realtime)
- **Database**: PostgreSQL (via Supabase)
- **i18n**: next-intl
- **Hosting**: Vercel (free tier compatible)

## 📋 Database Schema

See `supabase/schema.sql` for the complete schema including:

- `users` - Extended user profiles
- `listings` - Marketplace items
- `listing_images` - Up to 5 images per listing
- `favorites` - User's saved listings
- `reports` - Report spam/fraud
- `messages` - In-app messaging

All tables include Row Level Security (RLS) policies for secure data access.

## 🚀 Setup Instructions

### Prerequisites

1. Node.js 18+ and Yarn
2. A Supabase account and project

### 1. Clone and Install

```bash
# Install dependencies
yarn install
```

### 2. Supabase Setup

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Create a new project or use existing one
3. Get your credentials from Project Settings → API:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (optional, for admin operations)

4. Run the database schema:
   - Go to SQL Editor in Supabase Dashboard
   - Copy content from `supabase/schema.sql`
   - Execute the SQL

5. Enable Google OAuth (optional):
   - Go to Authentication → Providers
   - Enable Google provider
   - Add your Google OAuth credentials

6. Create Storage Bucket:
   - The schema automatically creates the `listing-images` bucket
   - Verify it exists in Storage section

### 3. Environment Variables

Create `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

### 4. Run Development Server

```bash
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🌐 Deployment to Vercel

### Prerequisites
- Vercel account
- GitHub repository (optional but recommended)

### Steps

1. **Connect to Vercel**
   - Go to [Vercel Dashboard](https://vercel.com/dashboard)
   - Click "New Project"
   - Import your repository or upload project

2. **Configure Environment Variables**
   - Add all variables from `.env.local`
   - Make sure to set `NEXT_PUBLIC_BASE_URL` to your Vercel domain

3. **Configure Supabase**
   - Add your Vercel domain to Supabase Auth → URL Configuration → Redirect URLs
   - Format: `https://your-domain.vercel.app/auth/callback`

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete

### Post-Deployment

1. Test authentication flow
2. Test image uploads
3. Verify messaging works
4. Check all pages load correctly

## 📱 Project Structure

```
/app
├── app/
│   ├── auth/              # Authentication pages
│   │   ├── login/
│   │   ├── signup/
│   │   └── callback/
│   ├── listings/          # Listing pages
│   │   ├── create/
│   │   └── [id]/
│   ├── profile/           # User profile
│   ├── search/            # Search & filters
│   ├── messages/          # In-app messaging
│   ├── layout.tsx         # Root layout with i18n
│   ├── page.tsx           # Home page
│   └── globals.css        # Global styles
├── components/
│   └── ui/                # shadcn/ui components
├── lib/
│   └── supabase/          # Supabase client utilities
├── messages/              # i18n translations
│   ├── es.json
│   └── en.json
├── supabase/
│   └── schema.sql         # Database schema
└── middleware.ts          # Auth & i18n middleware
```

## 🔐 Security Features

- Row Level Security (RLS) on all database tables
- Secure authentication with Supabase Auth
- Protected API routes
- User-scoped data access
- Secure file uploads with user-based folders

## 🌍 Supported Cities

- Tijuana
- Ensenada
- Rosarito
- Mexicali
- Tecate

## 📋 Future Enhancements (Phase 2+)

- [ ] Admin panel for managing reports
- [ ] Map view for listings
- [ ] Email notifications
- [ ] Push notifications
- [ ] Advanced analytics
- [ ] User ratings and reviews
- [ ] Payment integration (optional)
- [ ] Social sharing improvements

## 🤝 Contributing

This is an MVP. Contributions for bug fixes and feature enhancements are welcome.

## 📄 License

MIT License

## 🆘 Support

For issues or questions:
1. Check Supabase logs in Dashboard
2. Check browser console for errors
3. Verify environment variables are set correctly
4. Ensure database schema is properly applied

---

Built with ❤️ for Baja California 🇲🇽
