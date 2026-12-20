// Ambient declarations for vendor modules that ship no TypeScript types.
// Covers only the surface used by this project.

declare module 'mustache' {
    interface IMustacheStatic {
        render(template: string, view: unknown): string;
        parse(template: string, tags?: string[]): any;
        Formatters: Record<string, (...args: any[]) => any>;
    }

    const mustache: IMustacheStatic;
    export default mustache;
}

declare module '@jvitela/mustache-wax' {
    function wax(mustache: unknown): void;
    export default wax;
}
