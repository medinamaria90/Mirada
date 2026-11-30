// Proyecto de Supabase (acceso con Google y progreso en la nube). La clave anónima es pública por diseño: solo
// deja hacer lo que permiten las reglas de la base (RLS: cada cuenta lee y escribe solo su fila). La clave de
// servicio nunca va aquí. Vacío = sin cuenta: el botón no aparece y no se hace ninguna petición.
// .github/workflows/supabase-despierta.yml lee estos dos valores de este archivo.
import { isNative } from '../native/bridge.js';

export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

// En la app Android (movil/) no hay nube en esta fase: el progreso se queda en el móvil.
export const cloudReady = (url = SUPABASE_URL, key = SUPABASE_ANON_KEY, native = isNative()) => !native && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key.length > 0;
