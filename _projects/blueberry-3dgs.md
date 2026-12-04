---
image: /assets/img/og/project-blueberry-3dgs.jpg
title: Blueberry bushes in 3D
project: 3DGS Blueberry
order: 3
lede: Measuring blueberry height and canopy volume in the field by reconstructing every bush with 3D Gaussian splatting, using camera poses from the robot instead of image matching.
pub_title: "Pose-Guided Multi-Camera 3D Gaussian Splatting for Blueberry Height and Canopy Volume Estimation"
# To show an interactive 3D view, add a .splat or .ply file under assets/splats/ and set:
# splat: /assets/splats/blueberry.splat
facts:
  - value: "277 / 293"
    label: plants reconstructed (94.5%)
  - value: "3.5%"
    label: height error (MAPE)
  - value: "5.8%"
    label: canopy volume error (MAPE)
  - value: "~25 min"
    label: per plant, vs. 55–90 with COLMAP
---

{% if page.splat %}
{% include splat.html src=page.splat caption="A blueberry bush reconstructed with pose-guided 3D Gaussian splatting. Drag to rotate." %}
{% endif %}

## The problem

Plant height and canopy volume guide cultivar evaluation and crop management, but measuring them by hand across large plantings is labour-intensive. 3D Gaussian splatting can rebuild a canopy from photos, *if* you know exactly where each photo was taken. The usual tool, COLMAP, estimates those camera poses by matching features across images. In the field this is slow, and repeated leaf patterns and moving foliage cause matching errors, especially across several cameras.

## Our approach

We skip pose estimation from images entirely. A ground robot carries three ZED X Mini stereo cameras (one overhead, two to the sides), and their visual-inertial tracking supplies the poses directly. The poses are filtered within each plant interval, used for sparse triangulation, and held fixed while the splats are optimized. Height and convex-hull canopy volume are then read off each reconstruction.

## Results

At Auburn University's E.V. Smith Research Center, the workflow extracted traits for 277 of 293 plants. Against field measurements, the height RMSE was 7.02 cm (3.51% MAPE) and the volume RMSE was 0.055 m³ (5.81% MAPE). On a matched 30-plant subset, it cut height error by about half and volume error by about 90% compared with COLMAP-based 3DGS. It was also two to three times faster.
