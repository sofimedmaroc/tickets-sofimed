  -- Updated trigger function for new profile structure
  -- Drop existing trigger and function first
  DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
  DROP FUNCTION IF EXISTS public.handle_new_user();

  -- Create new function that inserts into profiles with correct fields
  CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER SET search_path = ''
  AS $$
  BEGIN
    INSERT INTO public.profiles (
      id, 
      email, 
      full_name, 
      department, 
      subsidiary, 
      job_title,
      phone_number, 
      role,
      avatar_url
    )
    VALUES (
      NEW.id, 
      NEW.email,
      NEW.raw_user_meta_data ->> 'full_name', 
      NEW.raw_user_meta_data ->> 'department', 
      NEW.raw_user_meta_data ->> 'subsidiary',
      NEW.raw_user_meta_data ->> 'job_title', -- Use from metadata instead of static
      NEW.raw_user_meta_data ->> 'phone_number', 
      COALESCE(NEW.raw_user_meta_data ->> 'role', 'user'), -- Default to 'user' if not provided
      NEW.raw_user_meta_data ->> 'avatar_url' -- Can be null
    );
    RETURN NEW;
  END;
  $$;

  -- Create the trigger
  CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user(); 