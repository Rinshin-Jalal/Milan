// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "YouPlus",
    platforms: [
        .iOS(.v16)
    ],
    products: [
        .library(
            name: "YouPlus",
            targets: ["YouPlus"]
        )
    ],
    dependencies: [
        .package(url: "https://github.com/supabase-community/supabase-swift.git", from: "2.0.0"),
        .package(url: "https://github.com/livekit/client-sdk-swift.git", from: "2.0.0")
    ],
    targets: [
        .target(
            name: "YouPlus",
            dependencies: [
                .product(name: "Supabase", package: "supabase-swift"),
                .product(name: "LiveKit", package: "client-sdk-swift")
            ]
        )
    ]
)
