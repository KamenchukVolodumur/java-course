public class Hello {
    static int sum(int a, int b) { return a + b; }

    static String greet(String name, int n) { return "Hi, " + name + " #" + n; }

    public static void main(String[] args) {
        String who = args.length > 0 ? args[0] : "world";
        System.out.println(greet(who, sum(2, 3)));
    }
}
