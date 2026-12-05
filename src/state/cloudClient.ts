import { cloudConfig, createCloudApi } from '../core/cloudApi'

const config = cloudConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
export const cloudApi = config && createCloudApi(config)
