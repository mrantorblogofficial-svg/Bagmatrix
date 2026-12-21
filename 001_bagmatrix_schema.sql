-- BAGMATRIX Relational Schema & Row Level Security Migration

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_name TEXT NOT NULL UNIQUE CHECK (role_name IN ('user', 'editor', 'admin')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  company_name TEXT,
  role_name TEXT NOT NULL DEFAULT 'user' REFERENCES public.roles(role_name),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bag_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  tier TEXT NOT NULL DEFAULT 'standard' CHECK (tier IN ('budget', 'standard', 'premium')),
  size_class TEXT NOT NULL DEFAULT 'medium' CHECK (size_class IN ('small', 'medium', 'large')),
  primary_material TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  source_url TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  popularity_score INTEGER NOT NULL DEFAULT 0 CHECK (popularity_score >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bag_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  original_url TEXT NOT NULL,
  enhanced_url TEXT,
  quality_status TEXT NOT NULL DEFAULT 'original_preserved',
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bag_3d_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  asset_url TEXT NOT NULL,
  file_format TEXT NOT NULL CHECK (file_format IN ('glb', 'gltf')),
  supports_technical_mode BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  length_in NUMERIC(8,2) CHECK (length_in >= 0),
  width_in NUMERIC(8,2) CHECK (width_in >= 0),
  height_in NUMERIC(8,2) CHECK (height_in >= 0),
  depth_in NUMERIC(8,2) CHECK (depth_in >= 0),
  seam_allowance_in NUMERIC(8,3) NOT NULL DEFAULT 0.375 CHECK (seam_allowance_in >= 0),
  verification_status TEXT NOT NULL DEFAULT 'estimated' CHECK (
    verification_status IN ('verified', 'manufacturer_provided', 'estimated', 'missing')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pattern_pieces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  piece_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  length_in NUMERIC(8,2) NOT NULL CHECK (length_in >= 0),
  width_in NUMERIC(8,2) NOT NULL CHECK (width_in >= 0),
  seam_allowance_in NUMERIC(8,3) NOT NULL DEFAULT 0.375,
  material_name TEXT NOT NULL,
  is_preliminary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  main_fabric_name TEXT NOT NULL,
  fabric_width_in NUMERIC(6,2) NOT NULL DEFAULT 58,
  fabric_per_bag_yards NUMERIC(8,3) NOT NULL DEFAULT 0,
  lining_per_bag_yards NUMERIC(8,3) NOT NULL DEFAULT 0,
  foam_per_bag_yards NUMERIC(8,3) NOT NULL DEFAULT 0,
  zipper_inches_per_bag NUMERIC(8,2) NOT NULL DEFAULT 0,
  is_estimated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.material_calculations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID REFERENCES public.bag_designs(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  batch_quantity INTEGER NOT NULL CHECK (batch_quantity > 0),
  waste_percent NUMERIC(5,2) NOT NULL DEFAULT 10 CHECK (waste_percent >= 0 AND waste_percent <= 100),
  total_fabric_yards NUMERIC(10,2) NOT NULL,
  total_lining_yards NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.image_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  is_permitted BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.collection_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES public.image_sources(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  items_found INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.enhancement_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bag_image_id UUID NOT NULL REFERENCES public.bag_images(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'succeeded', 'fallback_original', 'failed')),
  provider_name TEXT NOT NULL DEFAULT 'none',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  design_id UUID NOT NULL REFERENCES public.bag_designs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, design_id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bag_designs_category ON public.bag_designs(category_id);
CREATE INDEX IF NOT EXISTS idx_bag_designs_approval ON public.bag_designs(approval_status);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON public.favorites(user_id);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bag_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- Public read only for approved designs
CREATE POLICY "Public can read approved bag designs"
  ON public.bag_designs FOR SELECT
  USING (approval_status = 'approved');

-- Users manage their own favorites
CREATE POLICY "Users manage own favorites"
  ON public.favorites FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Seed default roles
INSERT INTO public.roles (role_name, description)
VALUES
  ('user', 'Standard manufacturer or designer user'),
  ('editor', 'Content and specification editor'),
  ('admin', 'Full platform administrator')
ON CONFLICT (role_name) DO NOTHING;
