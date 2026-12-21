// Типы приёмника для тестов игры.
declare const relay: { fetch(request: Request, env: { GITHUB_TOKEN: string }): Promise<Response> };
export default relay;
