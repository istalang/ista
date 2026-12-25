/**
 * Errors the operating system raised, which Node marks with an errno and its code (`ENOENT`,
 * `EACCES`, `ENOTDIR`). Every module that touches the file system tells them apart through here, so
 * what counts as a system error, and which of them say that a path names nothing, is decided once.
 */

/** An error the operating system raised. */
type SystemError = Error & { readonly errno: number; readonly code: string };

export function isSystemError(error: unknown): error is SystemError {
  return (
    error instanceof Error && 'errno' in error && 'code' in error && typeof error.code === 'string'
  );
}

/**
 * What `read` gives, or undefined where the path it reads names nothing: no entry, or a path
 * through something that is no directory. Any other error is the system refusing, and propagates.
 */
export function orNothing<Read>(read: () => Read): Read | undefined {
  try {
    return read();
  } catch (error) {
    if (isSystemError(error) && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) {
      return undefined;
    }
    throw error;
  }
}
